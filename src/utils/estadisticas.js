/* Incidencias de un partido: { tipo, equipo, jugador, asistencia, minuto } */
export const TIPOS = [['gol', 'Gol'], ['penal', 'Gol de penal'], ['autogol', 'Autogol'], ['amarilla', 'Amarilla'], ['roja', 'Roja']]
export const esGol = i => i.tipo === 'gol' || i.tipo === 'penal' || i.tipo === 'autogol'
export const AMARILLAS_SUSPENSION = 5

const limpio = s => String(s || '').trim().replace(/\s+/g, ' ')
const llave = (equipo, j) => `${equipo}|${limpio(j).toLocaleLowerCase('es')}`

/** Goles por equipo según las incidencias; el autogol cuenta para el rival. */
export function golesDe(incidencias, localId) {
  let local = 0, visitante = 0
  incidencias.filter(esGol).forEach(i => { ((i.equipo === localId) !== (i.tipo === 'autogol')) ? local++ : visitante++ })
  return { local, visitante }
}

export function estadisticas(torneo) {
  const mapa = new Map()
  const de = (equipo, jugador) => {
    const k = llave(equipo, jugador)
    if (!mapa.has(k)) mapa.set(k, { id: k, equipo, jugador: limpio(jugador), goles: 0, penales: 0, asistencias: 0, amarillas: 0, rojas: 0 })
    return mapa.get(k)
  }
  const suspension = new Map() // jugador → jornada en que se ganó
  const ultima = {}
  ;[...(torneo?.jornadas || [])].sort((a, b) => a.numero - b.numero).forEach(j => j.partidos.filter(p => p.jugado).forEach(p => {
    ultima[p.localId] = ultima[p.visitanteId] = j.numero
    ;(p.incidencias || []).forEach(i => {
      if (!limpio(i.jugador)) return
      const x = de(i.equipo, i.jugador)
      if (i.tipo === 'gol' || i.tipo === 'penal') { x.goles++; if (i.tipo === 'penal') x.penales++ }
      if (i.tipo === 'gol' && limpio(i.asistencia)) de(i.equipo, i.asistencia).asistencias++
      if (i.tipo === 'amarilla' && ++x.amarillas % AMARILLAS_SUSPENSION === 0) suspension.set(x.id, { jornada: j.numero, motivo: `${x.amarillas} amarillas` })
      if (i.tipo === 'roja') { x.rojas++; suspension.set(x.id, { jornada: j.numero, motivo: 'Tarjeta roja' }) }
    })
  }))
  const todos = [...mapa.values()]
  const orden = (...claves) => (a, b) => claves.reduce((r, c) => r || b[c] - a[c], 0) || a.jugador.localeCompare(b.jugador, 'es')
  return {
    todos,
    goleo: todos.filter(x => x.goles).sort(orden('goles', 'asistencias')),
    asistencias: todos.filter(x => x.asistencias).sort(orden('asistencias', 'goles')),
    tarjetas: todos.filter(x => x.amarillas || x.rojas).sort(orden('rojas', 'amarillas')),
    // Solo mientras su equipo no haya vuelto a jugar
    suspendidos: todos.filter(x => suspension.get(x.id)?.jornada === ultima[x.equipo]).map(x => ({ ...x, motivo: suspension.get(x.id).motivo })),
  }
}

export const jugadoresDe = (torneo, equipo) => [...new Set(estadisticas(torneo).todos.filter(x => x.equipo === equipo).map(x => x.jugador))].sort((a, b) => a.localeCompare(b, 'es'))
