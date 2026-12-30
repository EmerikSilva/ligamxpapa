import { getTeamById } from '../data/teams.js'
import { calculateStandings } from './standings.js'
import { estadisticas } from './estadisticas.js'

const nombre = id => getTeamById(id)?.name || id
const lista = xs => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}`)

/** Texto corto de una jornada, armado con los resultados capturados. */
export function resumenJornada(torneo, numero) {
  const j = torneo.jornadas.find(x => x.numero === numero)
  const jugados = (j?.partidos || []).filter(p => p.jugado)
  if (!jugados.length) return ''
  const hasta = n => calculateStandings(torneo.jornadas.filter(x => x.numero <= n))
  const tabla = hasta(numero), antes = hasta(numero - 1)
  const goles = jugados.reduce((n, p) => n + p.golesLocal + p.golesVisitante, 0)
  const dif = p => Math.abs(p.golesLocal - p.golesVisitante)
  const suma = p => p.golesLocal + p.golesVisitante
  const lineas = [`${torneo.nombre}, jornada ${numero}`]
  lineas.push('', ...jugados.map(p => `${nombre(p.localId)} ${p.golesLocal}-${p.golesVisitante} ${nombre(p.visitanteId)}`), '')
  const frases = [`Hubo ${goles} ${goles === 1 ? 'gol' : 'goles'} en ${jugados.length} ${jugados.length === 1 ? 'partido' : 'partidos'}.`]
  const goleada = [...jugados].sort((a, b) => dif(b) - dif(a))[0]
  if (dif(goleada) >= 3) {
    const [g, p] = goleada.golesLocal > goleada.golesVisitante ? [goleada.localId, goleada.visitanteId] : [goleada.visitanteId, goleada.localId]
    frases.push(`La goleada fue de ${nombre(g)} sobre ${nombre(p)}.`)
  } else {
    const movido = [...jugados].sort((a, b) => suma(b) - suma(a))[0]
    if (suma(movido) >= 4) frases.push(`El partido con más goles fue ${nombre(movido.localId)} contra ${nombre(movido.visitanteId)}.`)
  }
  const deVisita = jugados.filter(p => p.golesVisitante > p.golesLocal).map(p => nombre(p.visitanteId))
  if (deVisita.length) frases.push(`${lista(deVisita)} ${deVisita.length === 1 ? 'ganó' : 'ganaron'} de visita.`)
  const cambioLider = antes[0].pj && antes[0].team.id !== tabla[0].team.id
  frases.push(cambioLider ? `${tabla[0].team.name} es el nuevo líder, con ${tabla[0].pts} puntos.` : `${tabla[0].team.name} es líder con ${tabla[0].pts} puntos.`)
  if (antes[0].pj) {
    const top = t => t.slice(0, 8).map(s => s.team.id)
    const entran = top(tabla).filter(id => !top(antes).includes(id)), salen = top(antes).filter(id => !top(tabla).includes(id))
    if (entran.length) frases.push(`${lista(entran.map(nombre))} ${entran.length === 1 ? 'entra' : 'entran'} a zona de Liguilla en lugar de ${lista(salen.map(nombre))}.`)
  }
  const goleador = estadisticas({ jornadas: torneo.jornadas.filter(x => x.numero <= numero) }).goleo[0]
  if (goleador) frases.push(`${goleador.jugador} (${nombre(goleador.equipo)}) encabeza el goleo con ${goleador.goles}.`)
  if (jugados.length < j.partidos.length) frases.push(`Faltan ${j.partidos.length - jugados.length} por jugar o capturar.`)
  return [...lineas, frases.join(' ')].join('\n')
}

export const ultimaConResultados = torneo => Math.max(0, ...(torneo?.jornadas || []).filter(j => j.partidos.some(p => p.jugado)).map(j => j.numero)) || null
