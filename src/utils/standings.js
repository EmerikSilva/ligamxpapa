import { LIGA_MX_TEAMS } from '../data/teams.js'

/** lado: '' cuenta todo; 'local' o 'visitante' cuenta solo a quien jugó así. */
export function calculateStandings(jornadas, lado = '') {
  const map = {}
  LIGA_MX_TEAMS.forEach(t => {
    map[t.id] = { team: t, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0, form: [] }
  })
  const sumar = (s, gf, gc) => {
    s.pj++; s.gf += gf; s.gc += gc
    if (gf > gc) { s.g++; s.pts += 3; s.form.push('W') }
    else if (gf < gc) { s.p++; s.form.push('L') }
    else { s.e++; s.pts++; s.form.push('D') }
  }

  ;[...jornadas].sort((a, b) => a.numero - b.numero).forEach(jornada => {
    jornada.partidos.forEach(p => {
      if (!p.jugado || p.golesLocal == null || p.golesVisitante == null) return
      const L = map[p.localId], V = map[p.visitanteId]
      if (!L || !V) return
      const gl = Number(p.golesLocal), gv = Number(p.golesVisitante)
      if (lado !== 'visitante') sumar(L, gl, gv)
      if (lado !== 'local') sumar(V, gv, gl)
    })
  })

  return Object.values(map)
    .map(s => ({ ...s, dg: s.gf - s.gc, form: s.form.slice(-5) }))
    .sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf || a.team.name.localeCompare(b.team.name))
}

const mitad = jornadas => Math.ceil(Math.max(0, ...jornadas.map(j => j.numero)) / 2)
export const TABLAS = [
  ['general', 'General', j => [j]],
  ['local', 'De local', j => [j, 'local']],
  ['visitante', 'De visitante', j => [j, 'visitante']],
  ['mitad1', '1.ª mitad', j => [j.filter(x => x.numero <= mitad(j))]],
  ['mitad2', '2.ª mitad', j => [j.filter(x => x.numero > mitad(j))]],
  ['ultimas', 'Últimas 5 jornadas', j => [j.filter(x => x.partidos.some(p => p.jugado)).sort((a, b) => b.numero - a.numero).slice(0, 5)]],
]
export const tablaAlterna = (jornadas, id) => calculateStandings(...TABLAS.find(t => t[0] === id)[2](jornadas))
