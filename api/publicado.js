import { leer, modificar } from '../server/almacen.js'
import { Aviso, claveJuego, PUBLICADOS, ruta, sesionAdmin } from '../server/comun.js'
import { clavePush, enviar, quiere, suscriptores } from '../server/push.js'
import { getTeamById } from '../src/data/teams.js'
import { CLAUSURA_2027_ID, esClausura2027 } from '../src/data/clausura2027.js'
import { puntosDe } from '../src/utils/pronosticos.js'
import { partidosDe as partidosPorClave } from '../src/utils/quiniela.js'

const partidosDe = t => (t?.jornadas || []).flatMap(j => j.partidos)
const nombre = id => getTeamById(id)?.name || id

/** Mensaje con lo que sumó una persona en la quiniela por los resultados recién publicados. */
async function puntosNuevos(uid, torneo, antes) {
  const juego = (await leer(claveJuego(uid)).catch(() => null))?.datos
  const pr = juego?.grupos.length && juego.pr?.[esClausura2027(torneo) ? CLAUSURA_2027_ID : torneo.id]
  if (!pr) return null
  const viejos = partidosPorClave(antes, true)
  const suyos = [...partidosPorClave(torneo, true).values()].filter(p => p.jugado && !viejos.get(p.clave)?.jugado && pr[p.clave]?.l != null)
  if (!suyos.length) return null
  const n = suyos.reduce((a, p) => a + puntosDe(p, pr[p.clave]), 0)
  return { titulo: n ? `Sumaste ${n} ${n === 1 ? 'punto' : 'puntos'} en la quiniela` : 'Ya hay resultados en la quiniela', texto: `${suyos.length === 1 ? 'Ya cuenta 1 partido' : `Ya cuentan ${suyos.length} partidos`} que pronosticaste. Mira cómo va tu grupo.`, url: '/#/grupos', id: 'quiniela-puntos' }
}

/** Publica un torneo para todas las cuentas (POST) o deja de ofrecerlo (DELETE). */
export default ruta({ POST: 1, DELETE: 1 }, async (req, res) => {
  await sesionAdmin(req)
  if (req.method === 'DELETE') {
    const r = await modificar(PUBLICADOS, { lista: [] }, d => ({ lista: d.lista.filter(p => p.torneo.id !== req.body?.id) }))
    return res.json({ lista: r.lista })
  }

  const { torneo, activar, conResultados } = req.body || {}
  if (!torneo?.id || !torneo.nombre || !Array.isArray(torneo.jornadas) || !torneo.jornadas.every(j => Array.isArray(j?.partidos))) throw new Aviso('El torneo no tiene el formato esperado.', 400)
  if (!partidosDe(torneo).length) throw new Aviso('Agrega al menos un partido antes de publicarlo.')
  const { pronosticos, ...limpio } = torneo
  let anterior
  const r = await modificar(PUBLICADOS, { lista: [] }, d => {
    anterior = d.lista.find(p => p.torneo.id === limpio.id)
    const nuevo = { torneo: limpio, version: Date.now(), activar: !!activar, conResultados: !!conResultados }
    return { lista: [...d.lista.filter(p => p.torneo.id !== limpio.id), nuevo] }
  })

  // Aviso del resultado final a quien sigue a esos equipos, y de sus puntos a quien está en una quiniela
  let avisados = 0
  if (conResultados && clavePush() && anterior?.conResultados) {
    const yaJugados = new Set(partidosDe(anterior.torneo).filter(p => p.jugado).map(p => String(p.id)))
    const finales = partidosDe(limpio).filter(p => p.jugado && !yaJugados.has(String(p.id)))
    if (finales.length) {
      for (const s of await suscriptores()) {
        for (const p of finales.filter(f => s.equipo && quiere(s, 'equipo') && [f.localId, f.visitanteId].includes(s.equipo))) {
          avisados += await enviar(s, { titulo: 'Resultado final', texto: `${nombre(p.localId)} ${p.golesLocal}-${p.golesVisitante} ${nombre(p.visitanteId)}`, url: '/#/tabla', id: `final-${p.id}` })
        }
        const puntos = quiere(s, 'quiniela') && await puntosNuevos(s.uid, limpio, anterior.torneo)
        if (puntos) avisados += await enviar(s, puntos)
      }
    }
  }
  return res.json({ lista: r.lista, avisados })
})
