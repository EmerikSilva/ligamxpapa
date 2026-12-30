/* Pronósticos personales: torneo.pronosticos = { [partidoId]: { l, v } }. 3 puntos el marcador exacto, 1 el resultado. */
const signo = (l, v) => Math.sign(l - v)
const orden = p => `${p.fecha || '9999'}${p.hora || ''}`

export const comenzo = (p, ahora = Date.now()) => !!p.fecha && Date.parse(`${p.fecha}T${p.hora || '23:59'}:00-06:00`) <= ahora

export function puntosDe(p, pr) {
  if (!p.jugado || !pr) return null
  if (pr.l === p.golesLocal && pr.v === p.golesVisitante) return 3
  return signo(pr.l, pr.v) === signo(p.golesLocal, p.golesVisitante) ? 1 : 0
}

export function balance(torneo) {
  const pr = torneo?.pronosticos || {}
  const partidos = (torneo?.jornadas || []).flatMap(j => j.partidos)
  const hechos = partidos.filter(p => p.jugado && pr[p.id]).sort((a, b) => orden(a).localeCompare(orden(b))).map(p => puntosDe(p, pr[p.id]))
  let racha = 0, mejor = 0
  hechos.forEach(n => { racha = n > 0 ? racha + 1 : 0; mejor = Math.max(mejor, racha) })
  const completas = (torneo?.jornadas || []).filter(j => j.partidos.length > 0 && j.partidos.every(p => p.jugado)).length
  const pronosticadas = (torneo?.jornadas || []).filter(j => j.partidos.length > 0 && j.partidos.every(p => pr[p.id])).length
  return {
    puntos: hechos.reduce((a, b) => a + b, 0), contados: hechos.length,
    aciertos: hechos.filter(n => n > 0).length, exactos: hechos.filter(n => n === 3).length,
    racha, mejor, completas, pronosticadas, capturados: partidos.filter(p => p.jugado).length,
  }
}

const LOGROS = [
  ['Primer acierto', 'Acierta quién gana o que empatan', 'aciertos', 1],
  ['Vidente', 'Acierta un marcador exacto', 'exactos', 1],
  ['Ojo clínico', 'Acierta 10 marcadores exactos', 'exactos', 10],
  ['En racha', '3 aciertos seguidos', 'mejor', 3],
  ['Imparable', '7 aciertos seguidos', 'mejor', 7],
  ['Jornada pronosticada', 'Pronostica todos los partidos de una jornada', 'pronosticadas', 1],
  ['Jornada completa', 'Captura todos los resultados de una jornada', 'completas', 1],
  ['Media temporada', 'Completa 9 jornadas', 'completas', 9],
  ['Cronista oficial', 'Completa las 17 jornadas', 'completas', 17],
]
export const logros = b => LOGROS.map(([nombre, detalle, clave, meta]) => ({ nombre, detalle, meta, va: Math.min(b[clave], meta), listo: b[clave] >= meta }))
