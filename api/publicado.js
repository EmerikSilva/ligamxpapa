import { modificar } from '../server/almacen.js'
import { Aviso, PUBLICADOS, ruta, sesionAdmin } from '../server/comun.js'
import { clavePush, enviar, suscriptores } from '../server/push.js'
import { getTeamById } from '../src/data/teams.js'

const partidosDe = t => (t?.jornadas || []).flatMap(j => j.partidos)
const nombre = id => getTeamById(id)?.name || id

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

  // Aviso del resultado final a quien sigue a esos equipos
  let avisados = 0
  if (conResultados && clavePush() && anterior?.conResultados) {
    const yaJugados = new Set(partidosDe(anterior.torneo).filter(p => p.jugado).map(p => String(p.id)))
    const finales = partidosDe(limpio).filter(p => p.jugado && !yaJugados.has(String(p.id)))
    if (finales.length) {
      for (const s of await suscriptores()) {
        for (const p of finales.filter(f => s.equipo && [f.localId, f.visitanteId].includes(s.equipo))) {
          avisados += await enviar(s, { titulo: 'Resultado final', texto: `${nombre(p.localId)} ${p.golesLocal}-${p.golesVisitante} ${nombre(p.visitanteId)}`, url: '/#/tabla', id: `final-${p.id}` })
        }
      }
    }
  }
  return res.json({ lista: r.lista, avisados })
})
