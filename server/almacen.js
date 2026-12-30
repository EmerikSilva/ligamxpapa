import { abrir, cifrar, FaltaConfigurar } from './cripto.js'

/*
 * Documentos JSON cifrados, con control de versiones. Tres destinos:
 *  - postgres: si hay DATABASE_URL (la base de datos de Vercel/Neon)
 *  - blob:     si solo hay BLOB_READ_WRITE_TOKEN
 *  - memoria:  desarrollo local y pruebas
 * Con postgres, lo que aún esté en blob se copia la primera vez que se lee.
 *
 * leer()     → { datos, version } | null si no existe. Un fallo lanza error.
 * escribir() → nueva versión. Lanza Conflicto si alguien guardó antes.
 */
export class Conflicto extends Error {}

const BLOB = () => process.env.BLOB_READ_WRITE_TOKEN

const memoria = {
  tipo: 'memoria',
  mapa: (globalThis.__almacen ||= new Map()),
  async leer(k) { return this.mapa.get(k) || null },
  async escribir(k, crudo, version) {
    const actual = this.mapa.get(k)?.version ?? null
    if (actual !== version) throw new Conflicto()
    const v = (version || 0) + 1
    this.mapa.set(k, { crudo, version: v })
    return v
  },
  async borrar(k) { this.mapa.delete(k) },
  async listar(p) { return [...this.mapa.keys()].filter(k => k.startsWith(p)) },
}

const blob = {
  tipo: 'blob',
  async leer(k) {
    const { head, BlobNotFoundError } = await import('@vercel/blob')
    let info
    try { info = await head(k, { token: BLOB() }) } catch (e) {
      if (e instanceof BlobNotFoundError) return null
      throw e
    }
    // El parámetro evita recibir una copia vieja de la caché
    const r = await fetch(`${info.url}?v=${new Date(info.uploadedAt).getTime()}`, { cache: 'no-store' })
    if (!r.ok) throw new Error(`No se pudieron leer los datos (${r.status}).`)
    return { crudo: await r.text(), version: info.etag }
  },
  async escribir(k, crudo, version) {
    const { put, BlobError, BlobPreconditionFailedError } = await import('@vercel/blob')
    try {
      const r = await put(k, crudo, {
        access: 'public', addRandomSuffix: false, token: BLOB(), contentType: 'text/plain; charset=utf-8', cacheControlMaxAge: 60,
        ...(version ? { ifMatch: version, allowOverwrite: true } : { allowOverwrite: false }),
      })
      return r.etag
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError || (!version && e instanceof BlobError && /already exists/i.test(e.message))) throw new Conflicto()
      throw e
    }
  },
  async borrar(k) { const { del } = await import('@vercel/blob'); await del(k, { token: BLOB() }) },
  async listar(prefix) {
    const { list } = await import('@vercel/blob')
    const claves = []
    let cursor
    do {
      const r = await list({ prefix, cursor, token: BLOB() })
      claves.push(...r.blobs.map(b => b.pathname))
      cursor = r.hasMore ? r.cursor : null
    } while (cursor)
    return claves
  },
}

// Lo que se guarda desde que hay base de datos nunca estuvo en blob: no hace falta buscarlo allá
const SOLO_BASE = /^liga-mx\/(grupos|juego|comentarios|intentos|avisos)\//

/** consulta(sql, parametros) → filas. Se recibe para poder probarlo con otra base. */
export function crearPostgres(consulta, respaldo = null) {
  let lista
  const preparar = () => (lista ||= consulta(`CREATE TABLE IF NOT EXISTS documentos (
    clave text PRIMARY KEY, valor text NOT NULL, version integer NOT NULL DEFAULT 1, actualizado timestamptz NOT NULL DEFAULT now())`, [])
    // 23505: otra petición creó la tabla en el mismo instante
    .catch(e => { if (e.code === '23505') return; lista = null; throw e }))
  const fila = async k => (await consulta('SELECT valor, version FROM documentos WHERE clave = $1', [k]))[0]
  return {
    tipo: 'postgres',
    async leer(k) {
      await preparar()
      let f = await fila(k)
      if (!f && respaldo && !SOLO_BASE.test(k)) {
        const viejo = await respaldo.leer(k)
        if (!viejo) return null
        await consulta('INSERT INTO documentos (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING', [k, viejo.crudo])
        f = await fila(k)
      }
      return f ? { crudo: f.valor, version: f.version } : null
    },
    async escribir(k, crudo, version) {
      await preparar()
      const filas = version
        ? await consulta('UPDATE documentos SET valor = $2, version = version + 1, actualizado = now() WHERE clave = $1 AND version = $3 RETURNING version', [k, crudo, version])
        : await consulta('INSERT INTO documentos (clave, valor) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING version', [k, crudo])
      if (!filas.length) throw new Conflicto()
      return filas[0].version
    },
    async borrar(k) {
      await preparar()
      if (!SOLO_BASE.test(k)) await respaldo?.borrar(k)
      await consulta('DELETE FROM documentos WHERE clave = $1', [k])
    },
    async listar(p) {
      await preparar()
      const filas = await consulta('SELECT clave FROM documentos WHERE left(clave, length($1)) = $1', [p])
      return [...new Set([...filas.map(f => f.clave), ...(respaldo && !SOLO_BASE.test(p) ? await respaldo.listar(p) : [])])]
    },
  }
}

let elegido
export function usarDestino(d) { elegido = d }
async function destino() {
  if (elegido) return elegido
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (process.env.ALMACEN === 'memoria' && !process.env.VERCEL) elegido = memoria
  else if (url) {
    const { neon } = await import('@neondatabase/serverless')
    const sql = neon(url)
    elegido = crearPostgres((texto, valores) => sql.query(texto, valores), BLOB() ? blob : null)
  } else if (BLOB()) elegido = blob
  else throw new FaltaConfigurar('Falta conectar el almacenamiento en Vercel.')
  return elegido
}

export async function tipoAlmacen() { return (await destino()).tipo }

export async function leer(clave) {
  const r = await (await destino()).leer(clave)
  return r && { datos: abrir(r.crudo), version: r.version }
}
export async function escribir(clave, datos, version = null) {
  return (await destino()).escribir(clave, cifrar(JSON.stringify(datos)), version)
}
export async function borrar(clave) { return (await destino()).borrar(clave) }
export async function listar(prefijo) { return (await destino()).listar(prefijo) }

/** Lee, cambia y guarda. Si otro guardó en medio, repite con los datos nuevos. */
export async function modificar(clave, inicial, cambio) {
  for (let i = 0; i < 5; i++) {
    const actual = await leer(clave)
    const nuevo = await cambio(actual ? actual.datos : inicial)
    if (nuevo === undefined) return undefined
    try { await escribir(clave, nuevo, actual?.version ?? null); return nuevo } catch (e) {
      if (!(e instanceof Conflicto)) throw e
      await new Promise(r => setTimeout(r, 60 * (i + 1) + Math.random() * 80))
    }
  }
  throw new Error('Hay demasiados cambios al mismo tiempo. Intenta de nuevo.')
}
