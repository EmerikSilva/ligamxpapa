const orden = p => `${p.fecha || ''}${p.hora || ''}`
const hay = x => x != null && x !== ''

function deLiguilla(liguilla) {
  const cruces = [...(liguilla?.cuartos || []).map(m => ['Cuartos', m]), ...(liguilla?.semis || []).map(m => ['Semifinal', m]), ...(liguilla?.final ? [['Final', liguilla.final]] : [])]
  return cruces.filter(([, m]) => m.homeId && m.awayId).flatMap(([ronda, m]) => [
    { id: `${m.id}-ida`, detalle: `${ronda}, ida`, localId: m.homeId, visitanteId: m.awayId, golesLocal: m.idaHome, golesVisitante: m.idaAway, fecha: m.idaFecha, hora: m.idaHora },
    { id: `${m.id}-vuelta`, detalle: `${ronda}, vuelta`, localId: m.awayId, visitanteId: m.homeId, golesLocal: m.vueltaHome, golesVisitante: m.vueltaAway, fecha: m.vueltaFecha, hora: m.vueltaHora },
  ]).map(p => ({ ...p, jugado: hay(p.golesLocal) && hay(p.golesVisitante) }))
}

/** Todos los partidos entre dos equipos en los torneos guardados: liga, Liguilla y Concacaf. */
export function caraACara(torneos = [], a, b) {
  const partidos = torneos.flatMap((t, i) => [
    ...(t.jornadas || []).flatMap(j => j.partidos.map(p => ({ ...p, detalle: `Jornada ${j.numero}` }))),
    ...deLiguilla(t.liguilla),
    ...(t.concacaf || []).map(p => ({ ...p, localId: p.local, visitanteId: p.visitante, detalle: `Concacaf, ${p.ronda}` })),
  ].filter(p => a !== b && [p.localId, p.visitanteId].includes(a) && [p.localId, p.visitanteId].includes(b))
    .map(p => ({ ...p, clave: `${t.id}-${p.detalle}-${p.id}`, torneo: t.nombre, i })))
  // Los más recientes primero; sin fecha, por el orden de los torneos
  const jugados = partidos.filter(p => p.jugado).sort((x, y) => orden(y).localeCompare(orden(x)) || y.i - x.i)
  const r = { jugados, proximos: partidos.filter(p => !p.jugado && p.fecha).sort((x, y) => orden(x).localeCompare(orden(y))), ganaA: 0, empates: 0, ganaB: 0, golesA: 0, golesB: 0 }
  for (const p of jugados) {
    const [ga, gb] = (p.localId === a ? [p.golesLocal, p.golesVisitante] : [p.golesVisitante, p.golesLocal]).map(Number)
    r.golesA += ga; r.golesB += gb
    if (ga > gb) r.ganaA++; else if (gb > ga) r.ganaB++; else r.empates++
  }
  return r
}
