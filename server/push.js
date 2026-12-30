import { claveAvisos, sitio } from './comun.js'
import { leer, listar, modificar } from './almacen.js'

export const clavePush = () => (process.env.VAPID_PUBLICA && process.env.VAPID_PRIVADA ? process.env.VAPID_PUBLICA : null)

// Solo se envía a los servicios de avisos de los navegadores, no a cualquier dirección
const SERVICIOS = [/^fcm\.googleapis\.com$/, /\.push\.apple\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/]
export function destinoValido(sub) {
  try {
    const u = new URL(sub.endpoint)
    return u.protocol === 'https:' && SERVICIOS.some(r => r.test(u.hostname)) && !!sub.keys?.p256dh && !!sub.keys?.auth
  } catch { return false }
}

export async function suscriptores() {
  const docs = await Promise.all((await listar(claveAvisos('').replace('.json', ''))).map(k => leer(k).catch(() => null)))
  return docs.filter(d => d?.datos.subs?.length).map(d => d.datos)
}

/* Qué quiere recibir cada persona. Sin elegir nada, recibe todo. */
export const TIPOS = ['equipo', 'quiniela', 'grupos']
export const quiere = (s, tipo) => s.pref?.[tipo] !== false

let sustituto = null
export function usarEnvio(fn) { sustituto = fn } // para las pruebas

export async function enviar({ uid, subs }, mensaje) {
  if (sustituto) return sustituto(uid, mensaje)
  const webpush = (await import('web-push')).default
  webpush.setVapidDetails(process.env.VAPID_CONTACTO || sitio(), process.env.VAPID_PUBLICA, process.env.VAPID_PRIVADA)
  const vencidas = []
  let ok = 0
  await Promise.all(subs.map(s => webpush.sendNotification(s, JSON.stringify(mensaje), { TTL: 6 * 3600 })
    .then(() => { ok++ }, e => { if (e.statusCode === 404 || e.statusCode === 410) vencidas.push(s.endpoint) })))
  if (vencidas.length) await modificar(claveAvisos(uid), null, d => d && { ...d, subs: d.subs.filter(s => !vencidas.includes(s.endpoint)) })
  return ok
}

/** Avisa a varias personas. Nunca hace fallar ni retrasa mucho la acción que lo provocó. */
export async function avisar(uids, tipo, mensaje) {
  if (!clavePush() || !uids.length) return
  const todo = Promise.all(uids.map(async uid => {
    const s = (await leer(claveAvisos(uid)))?.datos
    if (s?.subs?.length && quiere(s, tipo)) await enviar(s, mensaje)
  }).map(p => p.catch(e => console.error('[aviso]', e.message))))
  await Promise.race([todo, new Promise(r => { setTimeout(r, 4000).unref?.() })])
}

const DOS_DIAS = 48 * 3600e3
/** Deja solo los mensajes que esa persona no ha recibido y los anota, para no repetirlos. */
export async function sinRepetir(uid, mensajes) {
  let nuevos = []
  await modificar(claveAvisos(uid), null, d => {
    const ya = Object.fromEntries(Object.entries(d?.ya || {}).filter(([, ts]) => Date.now() - ts < DOS_DIAS))
    nuevos = d ? mensajes.filter(m => !ya[m.id]) : []
    if (!nuevos.length) return undefined
    nuevos.forEach(m => { ya[m.id] = Date.now() })
    return { ...d, ya }
  })
  return nuevos
}
