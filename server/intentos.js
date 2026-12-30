import { huella } from './cripto.js'
import { borrar, leer, modificar, tipoAlmacen } from './almacen.js'
import { Aviso } from './comun.js'

/*
 * Límite de intentos. El conteo vive en memoria y, al llegar al tope, el bloqueo se guarda
 * para que valga en todos los servidores. Con postgres se guarda cada intento; con blob no,
 * porque su plan gratuito limita las escrituras.
 */
const memoria = (globalThis.__intentos ||= new Map())
const VENTANA = 15 * 60e3
const ruta = k => `liga-mx/intentos/${k}.json`

export const ipDe = req => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'local').split(',')[0].trim()

const vigente = d => (d && Date.now() - d.desde < VENTANA ? d : { n: 0, desde: Date.now() })

export async function revisar(nombre, max) {
  const k = huella(nombre)
  const local = vigente(memoria.get(k))
  const d = local.n >= max ? local : vigente((await leer(ruta(k)))?.datos)
  if (d.n < max) return
  const min = Math.max(1, Math.ceil((d.desde + VENTANA - Date.now()) / 60e3))
  throw new Aviso(`Demasiados intentos. Espera ${min} ${min === 1 ? 'minuto' : 'minutos'} y vuelve a probar.`, 429)
}

export async function anotar(nombre, max) {
  const k = huella(nombre)
  const d = vigente(memoria.get(k))
  d.n++
  memoria.set(k, d)
  if (memoria.size > 5000) memoria.delete(memoria.keys().next().value)
  if (await tipoAlmacen() !== 'blob') await modificar(ruta(k), null, g => { const v = vigente(g); return { n: v.n + 1, desde: v.desde } })
  else if (d.n === max) await modificar(ruta(k), null, () => d)
}

export async function olvidar(nombre) {
  const k = huella(nombre)
  if (memoria.delete(k)) await borrar(ruta(k)).catch(() => {})
}
