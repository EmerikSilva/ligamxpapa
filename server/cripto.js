import { createCipheriv, createDecipheriv, createHmac, pbkdf2 as _pbkdf2, randomBytes, scryptSync, timingSafeEqual } from 'crypto'
import { promisify } from 'util'

const pbkdf2 = promisify(_pbkdf2)

export class FaltaConfigurar extends Error {}

/** Sin TOKEN_SECRET la app no funciona: el repositorio es público y una clave escrita aquí no protegería nada. */
function secreto() {
  const s = process.env.TOKEN_SECRET
  if (!s) throw new FaltaConfigurar('Falta configurar TOKEN_SECRET en el servidor.')
  return s
}

/* ── Cifrado (AES-256-GCM) ─────────────────────────────── */
const claves = new Map()
function claveDe(s) {
  if (!claves.has(s)) claves.set(s, scryptSync(s, 'liga-mx-encrypt-salt-v1', 32))
  return claves.get(s)
}
// Clave que usaban las primeras versiones cuando faltaba TOKEN_SECRET. Solo sirve para
// leer datos de entonces; todo lo que se escribe usa la clave configurada.
const CLAVE_ANTIGUA = 'liga-mx-tok-fallback'

export function cifrar(texto) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', claveDe(secreto()), iv)
  const enc = Buffer.concat([c.update(texto, 'utf8'), c.final()])
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64')
}

function descifrarCon(clave, b64) {
  const buf = Buffer.from(b64, 'base64')
  const d = createDecipheriv('aes-256-gcm', claveDe(clave), buf.subarray(0, 12))
  d.setAuthTag(buf.subarray(12, 28))
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8')
}

/** Lee un documento guardado. Si no se puede leer lanza un error: nunca lo da por vacío. */
export function abrir(crudo) {
  for (const clave of [secreto(), CLAVE_ANTIGUA]) {
    try { return JSON.parse(descifrarCon(clave, crudo)) } catch { /* se prueba la siguiente */ }
  }
  try { return JSON.parse(crudo) } catch { throw new Error('No se pudieron descifrar los datos guardados.') }
}

/* ── Firmas y sesiones ─────────────────────────────────── */
const hmac = s => createHmac('sha256', secreto()).update(s).digest('hex')
export function iguales(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b))
  return x.length === y.length && timingSafeEqual(x, y)
}

const SESION = 30 * 24 * 3600e3
export function crearToken(uid) {
  const pay = `${uid}:${Date.now()}`
  return Buffer.from(`${pay}:${hmac(pay)}`).toString('base64')
}
export function verificarToken(token) {
  if (!token) return null
  const partes = Buffer.from(String(token), 'base64').toString('utf8').split(':')
  if (partes.length !== 3) return null
  const [uid, ts, firma] = partes
  if (!iguales(hmac(`${uid}:${ts}`), firma)) return null
  return Date.now() - Number(ts) <= SESION ? uid : null
}

/** Enlace firmado para un solo propósito ("ics", "clave"…). No sirve como sesión. */
export function firmar(proposito, valor, extra = '') {
  return `${Buffer.from(valor).toString('base64url')}.${createHmac('sha256', secreto()).update(`${proposito}|${valor}|${extra}`).digest('base64url')}`
}
export function valorDe(enlace) { return Buffer.from(String(enlace || '').split('.')[0], 'base64url').toString('utf8') }
export function firmaValida(proposito, enlace, extra = '') {
  return iguales(firmar(proposito, valorDe(enlace), extra), enlace || '')
}
export const huella = s => hmac(`huella|${s}`).slice(0, 32)

/* ── Contraseñas (PBKDF2) ──────────────────────────────── */
function hashAntiguo(s) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36) + s.length.toString(36)
}
export async function hashClave(clave) {
  const sal = randomBytes(16).toString('hex')
  return `pbkdf2:${sal}:${(await pbkdf2(clave, sal, 100_000, 64, 'sha512')).toString('hex')}`
}
export async function claveCorrecta(clave, guardada) {
  if (!guardada) return false
  if (!guardada.includes(':')) return iguales(hashAntiguo(clave), guardada)
  const [, sal, hash] = guardada.split(':')
  return iguales((await pbkdf2(clave, sal, 100_000, 64, 'sha512')).toString('hex'), hash)
}
