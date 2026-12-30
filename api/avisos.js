import { leer, modificar } from '../server/almacen.js'
import { iguales } from '../server/cripto.js'
import { Aviso, claveAvisos, claveDatos, PUBLICADOS, ruta, sesion } from '../server/comun.js'
import { clavePush, destinoValido, enviar, suscriptores } from '../server/push.js'
import { getTeamById } from '../src/data/teams.js'
import { preparar } from '../src/utils/publicados.js'

const nombre = x => getTeamById(x)?.name || x
const texto = (v, n) => String(v ?? '').slice(0, n)

/** Partidos de un equipo en una fecha (hora del centro de México). */
export function partidosDelDia(torneo, equipo, fecha) {
  return [
    ...(torneo?.jornadas || []).flatMap(j => j.partidos.map(p => ({ ...p, local: p.localId, visitante: p.visitanteId, equipos: [p.localId, p.visitanteId] }))),
    ...(torneo?.concacaf || []),
  ].filter(p => p.fecha === fecha && !p.jugado && p.equipos.includes(equipo))
}

function horaEn(p, tz) {
  if (!p.hora) return ''
  const opciones = { hour: 'numeric', minute: '2-digit', hour12: true }
  const d = new Date(`${p.fecha}T${p.hora}:00-06:00`)
  try { return d.toLocaleTimeString('es-MX', { ...opciones, timeZone: tz }) } catch { return d.toLocaleTimeString('es-MX', { ...opciones, timeZone: 'America/Mexico_City' }) }
}

async function diario() {
  const fecha = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10)
  const publicados = (await leer(PUBLICADOS))?.datos.lista
  let enviados = 0
  for (const s of (await suscriptores()).filter(x => x.equipo)) {
    const guardado = await leer(claveDatos(s.uid)).catch(() => null)
    if (!guardado) continue
    const datos = preparar(guardado.datos, publicados)
    const torneo = datos.torneos.find(t => t.id === datos.torneoActualId)
    for (const p of partidosDelDia(torneo, s.equipo, fecha)) {
      const hora = horaEn(p, s.tz)
      enviados += await enviar(s, { titulo: `Hoy juega ${nombre(s.equipo)}`, texto: `${nombre(p.local)} vs ${nombre(p.visitante)}${hora ? `, ${hora}` : ''}`, url: '/#/inicio', id: `hoy-${p.id}` })
    }
  }
  return enviados
}

export default ruta({ GET: 1, POST: 1, DELETE: 1 }, async (req, res) => {
  if (req.method === 'GET') {
    // Vercel llama a esta dirección una vez al día con CRON_SECRET
    const secreto = process.env.CRON_SECRET
    if (secreto && iguales(req.headers.authorization || '', `Bearer ${secreto}`)) return res.json({ enviados: clavePush() ? await diario() : 0 })
    return res.json({ clave: clavePush() })
  }

  const uid = sesion(req)
  const { sub, equipo, tz } = req.body || {}
  if (req.method === 'DELETE') {
    await modificar(claveAvisos(uid), null, d => (d ? { ...d, subs: d.subs.filter(s => s.endpoint !== sub?.endpoint) } : undefined))
    return res.json({ ok: true })
  }
  if (!clavePush()) throw new Aviso('Los avisos todavía no están activados en este sitio.')
  if (!destinoValido(sub)) throw new Aviso('Tu navegador no entregó una suscripción válida.', 400)
  const limpia = { endpoint: sub.endpoint, keys: { p256dh: texto(sub.keys.p256dh, 200), auth: texto(sub.keys.auth, 100) } }
  await modificar(claveAvisos(uid), { subs: [] }, d => ({
    uid, equipo: texto(equipo, 40), tz: texto(tz, 60),
    subs: [...d.subs.filter(s => s.endpoint !== limpia.endpoint), limpia].slice(-5),
  }))
  return res.json({ ok: true })
})
