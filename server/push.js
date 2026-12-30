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

export async function enviar({ uid, subs }, mensaje) {
  const webpush = (await import('web-push')).default
  webpush.setVapidDetails(process.env.VAPID_CONTACTO || sitio(), process.env.VAPID_PUBLICA, process.env.VAPID_PRIVADA)
  const vencidas = []
  let ok = 0
  await Promise.all(subs.map(s => webpush.sendNotification(s, JSON.stringify(mensaje), { TTL: 6 * 3600 })
    .then(() => { ok++ }, e => { if (e.statusCode === 404 || e.statusCode === 410) vencidas.push(s.endpoint) })))
  if (vencidas.length) await modificar(claveAvisos(uid), null, d => d && { ...d, subs: d.subs.filter(s => !vencidas.includes(s.endpoint)) })
  return ok
}
