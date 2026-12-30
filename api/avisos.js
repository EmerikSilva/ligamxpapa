import { leer, modificar } from '../server/almacen.js'
import { iguales } from '../server/cripto.js'
import { Aviso, claveAvisos, claveDatos, claveGrupo, claveJuego, PUBLICADOS, ruta, sesion } from '../server/comun.js'
import { anotar, revisar } from '../server/intentos.js'
import { clavePush, destinoValido, enviar, quiere, sinRepetir, suscriptores, TIPOS } from '../server/push.js'
import { esTareaDeAvisos } from '../server/github.js'
import { oficiales } from '../server/torneos.js'
import { getTeamById } from '../src/data/teams.js'
import { preparar } from '../src/utils/publicados.js'
import { cerrado, partidosDe as partidosPorClave } from '../src/utils/quiniela.js'

const nombre = x => getTeamById(x)?.name || x
const texto = (v, n) => String(v ?? '').slice(0, n)

/** Partidos de un equipo en una fecha (hora del centro de México). */
export const partidosDelDia = (torneo, equipo, fecha) => partidosDe(torneo, equipo).filter(p => p.fecha === fecha)
function partidosDe(torneo, equipo) {
  return [
    ...(torneo?.jornadas || []).flatMap(j => j.partidos.map(p => ({ ...p, local: p.localId, visitante: p.visitanteId, equipos: [p.localId, p.visitanteId] }))),
    ...(torneo?.concacaf || []),
  ].filter(p => p.fecha && !p.jugado && p.equipos.includes(equipo))
}

function horaEn(p, tz) {
  if (!p.hora) return ''
  const opciones = { hour: 'numeric', minute: '2-digit', hour12: true }
  const d = new Date(`${p.fecha}T${p.hora}:00-06:00`)
  try { return d.toLocaleTimeString('es-MX', { ...opciones, timeZone: tz }) } catch { return d.toLocaleTimeString('es-MX', { ...opciones, timeZone: 'America/Mexico_City' }) }
}

const cuando = p => Date.parse(`${p.fecha}T${p.hora}:00-06:00`)
const ANTES = 75 * 60e3 // cubre la hora previa aunque el programador se retrase

/** Mensajes sobre el equipo favorito. */
function deEquipo(s, torneo, pronto, fecha) {
  const partidos = pronto ? partidosDe(torneo, s.equipo).filter(p => p.hora && cuando(p) > Date.now() && cuando(p) - Date.now() <= ANTES) : partidosDelDia(torneo, s.equipo, fecha)
  return partidos.map(p => {
    const hora = horaEn(p, s.tz), juego = `${nombre(p.local)} vs ${nombre(p.visitante)}${hora ? `, ${hora}` : ''}`
    return pronto ? { titulo: `${nombre(s.equipo)} juega en un rato`, texto: juego, url: '/#/inicio', id: `hora-${p.id}` } : { titulo: `Hoy juega ${nombre(s.equipo)}`, texto: juego, url: '/#/inicio', id: `hoy-${p.id}-${fecha}` }
  })
}

/** Recordatorio de los partidos sin pronóstico, solo para quien está en un grupo de ese torneo. */
async function deQuiniela(s, torneos, pronto, fecha) {
  const juego = (await leer(claveJuego(s.uid)))?.datos
  if (!juego?.grupos.length) return []
  const suyos = new Set((await Promise.all(juego.grupos.map(g => leer(claveGrupo(g))))).filter(g => g?.datos.miembros.includes(s.uid)).map(g => g.datos.torneo))
  return torneos.filter(t => suyos.has(t.id)).flatMap(t => {
    const pr = juego.pr?.[t.id] || {}
    const faltan = [...t.partidos.values()].filter(p => p.hora && !cerrado(p) && pr[p.clave]?.l == null && (pronto ? cuando(p) - Date.now() <= ANTES : p.fecha === fecha))
    if (!faltan.length) return []
    const [p] = faltan, uno = faltan.length === 1
    return [{
      titulo: pronto ? 'Tu pronóstico está por cerrar' : 'Hoy hay partidos por pronosticar',
      texto: uno ? `Te falta ${nombre(p.localId)} vs ${nombre(p.visitanteId)}.` : `Te faltan ${faltan.length} partidos de la quiniela.`,
      url: `/#/pronosticos/${p.numero}`, id: `falta-${pronto ? p.clave : fecha}`,
    }]
  })
}

/** pronto = partidos de la próxima hora; si no, los de hoy. */
async function recordar(pronto) {
  const suscritos = await suscriptores()
  if (!suscritos.length) return 0
  const fecha = new Date(Date.now() - 6 * 3600e3).toISOString().slice(0, 10)
  const publicados = (await leer(PUBLICADOS))?.datos.lista
  const torneos = (await oficiales()).map(t => ({ id: t.id, partidos: partidosPorClave(t.torneo, t.conResultados) }))
  let enviados = 0
  for (const s of suscritos) {
    try {
      const mensajes = []
      if (s.equipo && quiere(s, 'equipo')) {
        const guardado = await leer(claveDatos(s.uid))
        if (guardado) {
          const datos = preparar(guardado.datos, publicados)
          mensajes.push(...deEquipo(s, datos.torneos.find(t => t.id === datos.torneoActualId), pronto, fecha))
        }
      }
      if (quiere(s, 'quiniela')) mensajes.push(...await deQuiniela(s, torneos, pronto, fecha))
      if (mensajes.length) for (const m of await sinRepetir(s.uid, mensajes)) enviados += await enviar(s, m)
    } catch (e) { console.error('[avisos]', e.message) } // el problema de una cuenta no detiene a las demás
  }
  return enviados
}

export default ruta({ GET: 1, POST: 1, DELETE: 1 }, async (req, res) => {
  if (req.method === 'GET') {
    // Vercel llama una vez al día con CRON_SECRET; GitHub, cada 15 minutos con ?tipo=pronto y su propia firma
    const secreto = process.env.CRON_SECRET, credencial = req.headers.authorization || '', pronto = req.query?.tipo === 'pronto'
    const permitido = (secreto && iguales(credencial, `Bearer ${secreto}`)) || (pronto && await esTareaDeAvisos(credencial.replace('Bearer ', '')))
    if (permitido) return res.json({ enviados: clavePush() ? await recordar(pronto) : 0 })
    return res.json({ clave: clavePush() })
  }

  const uid = sesion(req)
  const { sub, equipo, tz, pref, probar } = req.body || {}
  if (req.method === 'DELETE') {
    await modificar(claveAvisos(uid), null, d => (d ? { ...d, subs: d.subs.filter(s => s.endpoint !== sub?.endpoint) } : undefined))
    return res.json({ ok: true })
  }
  if (!clavePush()) throw new Aviso('Los avisos todavía no están activados en este sitio.')
  if (probar) {
    const limite = `probar|${uid}`
    await revisar(limite, 5)
    await anotar(limite, 5)
    const mio = (await leer(claveAvisos(uid)))?.datos
    const n = mio?.subs?.length ? await enviar(mio, { titulo: 'Los avisos funcionan', texto: 'Así te llegarán los de tus partidos y tus grupos.', url: '/#/inicio', id: 'prueba' }) : 0
    if (!n) throw new Aviso('No se pudo enviar. Desactiva los avisos, vuelve a activarlos e inténtalo de nuevo.')
    return res.json({ ok: true })
  }
  if (!destinoValido(sub)) throw new Aviso('Tu navegador no entregó una suscripción válida.', 400)
  const limpia = { endpoint: sub.endpoint, keys: { p256dh: texto(sub.keys.p256dh, 200), auth: texto(sub.keys.auth, 100) } }
  await modificar(claveAvisos(uid), { subs: [] }, d => ({
    ...d, uid, equipo: texto(equipo, 40), tz: texto(tz, 60),
    pref: Object.fromEntries(TIPOS.map(t => [t, pref?.[t] !== false])),
    subs: [...d.subs.filter(s => s.endpoint !== limpia.endpoint), limpia].slice(-5),
  }))
  return res.json({ ok: true })
})
