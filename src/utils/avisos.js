import { borrarAviso, claveDeAvisos, guardarAviso } from '../api/client'
import { aLocal, fmtHora } from './datetime'
import { getTeamById } from '../data/teams'

export const soportaAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const registro = async () => (await navigator.serviceWorker.getRegistration()) || null
const suscripcion = async () => (await registro())?.pushManager.getSubscription() || null
const bytes = b64 => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
/** Lo que el servidor necesita saber de los ajustes. */
export const preferencias = a => ({ equipo: a.equipo, pref: { equipo: a.avisoEquipo, quiniela: a.avisoQuiniela, grupos: a.avisoGrupos } })
const enviar = (sub, prefs) => guardarAviso({ sub: sub.toJSON(), ...prefs, tz: Intl.DateTimeFormat().resolvedOptions().timeZone })

export const avisosActivos = async () => soportaAvisos() && Notification.permission === 'granted' && !!(await suscripcion())

export async function activarAvisos(prefs) {
  // Primero el permiso: Safari y Firefox solo lo piden justo después de tocar el botón
  const permiso = await Notification.requestPermission()
  const { clave, error } = await claveDeAvisos()
  if (error) return error
  if (!clave) return 'Los avisos todavía no están activados en este sitio.'
  if (permiso !== 'granted') return 'Tu navegador tiene bloqueados los avisos de este sitio. Permítelos en el candado junto a la dirección.'
  const reg = await registro()
  if (!reg) return 'Recarga la página e inténtalo de nuevo.'
  try {
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(clave) })
    return (await enviar(sub, prefs)).error || null
  } catch { return 'Tu navegador no permitió activar los avisos.' }
}

export async function desactivarAvisos() {
  const sub = await suscripcion()
  if (!sub) return null
  const { error } = await borrarAviso(sub.toJSON())
  await sub.unsubscribe()
  return error || null
}

/** Mantiene al día el equipo y las preferencias en el servidor. */
export async function actualizarAvisos(prefs) {
  if (await avisosActivos()) await enviar(await suscripcion(), prefs)
}

/** Con la app abierta, avisa una hora antes. Devuelve cómo cancelarlo. */
export function programarRecordatorio(torneo, equipo) {
  const nombre = id => getTeamById(id)?.name || id
  const cuando = p => Date.parse(`${p.fecha}T${p.hora}:00-06:00`)
  const p = (torneo?.jornadas || []).flatMap(j => j.partidos)
    .filter(x => !x.jugado && x.fecha && x.hora && [x.localId, x.visitanteId].includes(equipo) && cuando(x) - 3600e3 > Date.now())
    .sort((a, b) => cuando(a) - cuando(b))[0]
  const falta = p && cuando(p) - 3600e3 - Date.now()
  if (!p || falta > 24 * 3600e3) return () => {}
  const t = setTimeout(async () => {
    if (!await avisosActivos()) return
    ;(await registro()).showNotification('Tu equipo juega en una hora', { body: `${nombre(p.localId)} vs ${nombre(p.visitanteId)}, ${fmtHora(aLocal(p.fecha, p.hora).hora)}`, icon: '/icono-192.png', tag: `hora-${p.id}`, data: { url: '/#/inicio' } })
  }, falta)
  return () => clearTimeout(t)
}
