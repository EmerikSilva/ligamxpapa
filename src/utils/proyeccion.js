import { LIGA_MX_TEAMS } from '../data/teams.js'
import { calculateStandings } from './standings.js'

const INICIAL = 1500
const LOCALIA = 60
const esperado = d => 1 / (1 + 10 ** (-d / 400))
const porFecha = (a, b) => `${a.fecha || '9'}${a.hora || ''}`.localeCompare(`${b.fecha || '9'}${b.hora || ''}`)
const todos = torneo => (torneo?.jornadas || []).flatMap(j => j.partidos.map(p => ({ ...p, numero: j.numero, jornadaId: j.id })))
const jugado = p => p.jugado && p.golesLocal != null && p.golesVisitante != null

/** Calificación tipo Elo: vencer a un rival fuerte o por más goles suma más. */
export function fuerza(torneo) {
  const r = Object.fromEntries(LIGA_MX_TEAMS.map(t => [t.id, INICIAL]))
  const ultimo = {}
  todos(torneo).filter(jugado).sort((a, b) => a.numero - b.numero || porFecha(a, b)).forEach(p => {
    if (!(p.localId in r) || !(p.visitanteId in r)) return
    const dif = p.golesLocal - p.golesVisitante
    const real = dif > 0 ? 1 : dif < 0 ? 0 : 0.5
    const cambio = 32 * Math.sqrt(Math.max(1, Math.abs(dif))) * (real - esperado(r[p.localId] + LOCALIA - r[p.visitanteId]))
    r[p.localId] += cambio; r[p.visitanteId] -= cambio
    ultimo[p.localId] = cambio; ultimo[p.visitanteId] = -cambio
  })
  return LIGA_MX_TEAMS.map(team => ({ team, valor: Math.round(r[team.id]), cambio: Math.round(ultimo[team.id] || 0) })).sort((a, b) => b.valor - a.valor)
}

/** Dificultad de visitar o recibir a un rival según su lugar en la tabla. null si aún no hay resultados. */
export function dificultad(tabla, rivalId, enCasa) {
  if (!tabla.some(s => s.pj)) return null
  const pos = tabla.findIndex(s => s.team.id === rivalId) + 1
  if (!pos) return null
  const v = (18 - pos) / 17 + (enCasa ? -0.15 : 0.15)
  return v >= 0.7 ? { nivel: 'dificil', texto: 'Difícil', pos } : v >= 0.35 ? { nivel: 'media', texto: 'Media', pos } : { nivel: 'facil', texto: 'Fácil', pos }
}

/** Aplica marcadores inventados { [partidoId]: [l, v] } sin tocar el torneo original. */
export function conSupuestos(jornadas, supuestos) {
  return jornadas.map(j => ({
    ...j, partidos: j.partidos.map(p => {
      const s = supuestos[p.id]
      return !jugado(p) && s && s[0] !== '' && s[1] !== '' && s[0] != null && s[1] != null ? { ...p, jugado: true, golesLocal: Number(s[0]), golesVisitante: Number(s[1]) } : p
    }),
  }))
}

// Azar repetible: con los mismos resultados salen los mismos porcentajes
function azar(semilla) {
  let a = semilla
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
function goles(media, rnd) {
  const limite = Math.exp(-media)
  let k = 0, p = rnd()
  while (p > limite && k < 9) { k++; p *= rnd() }
  return k
}
const medias = d => [1.38 * Math.exp(d / 650), 1.38 * Math.exp(-d / 650)]

export function marcadorAlAzar(torneo) {
  const r = Object.fromEntries(fuerza(torneo).map(f => [f.team.id, f.valor]))
  return p => medias(r[p.localId] + LOCALIA - r[p.visitanteId]).map(m => goles(m, Math.random))
}

/** Juega muchas veces lo que resta del torneo. Devuelve el % de entrar a los primeros ocho y material para explicar qué ayuda. */
export function simular(torneo, { veces = 3000, equipo = '' } = {}) {
  const base = calculateStandings(torneo.jornadas)
  const ids = LIGA_MX_TEAMS.map(t => t.id)
  const idx = Object.fromEntries(ids.map((id, i) => [id, i]))
  const calif = Object.fromEntries(fuerza(torneo).map(f => [f.team.id, f.valor]))
  const faltan = todos(torneo).filter(p => !jugado(p) && p.localId in idx && p.visitanteId in idx)
    .map(p => ({ p, l: idx[p.localId], v: idx[p.visitanteId], m: medias(calif[p.localId] + LOCALIA - calif[p.visitanteId]) }))
  const ini = { pts: ids.map(() => 0), dg: ids.map(() => 0), gf: ids.map(() => 0) }
  base.forEach(s => { const i = idx[s.team.id]; ini.pts[i] = s.pts; ini.dg[i] = s.dg; ini.gf[i] = s.gf })
  const rnd = azar(20270108 + base.reduce((n, s) => n + s.pj * 31 + s.gf, 0))
  const yo = idx[equipo]
  const entra = ids.map(() => 0), lider = ids.map(() => 0)
  const porPuntos = new Map()
  const siguiente = Math.min(...faltan.map(f => f.p.numero))
  const proximos = faltan.filter(f => f.p.numero === siguiente)
  const efecto = proximos.map(() => [[0, 0], [0, 0], [0, 0]])
  const orden = ids.map((_, i) => i)
  for (let n = 0; n < veces; n++) {
    const pts = [...ini.pts], dg = [...ini.dg], gf = [...ini.gf]
    const salio = []
    faltan.forEach(({ l, v, m, p }) => {
      const gl = goles(m[0], rnd), gv = goles(m[1], rnd)
      gf[l] += gl; gf[v] += gv; dg[l] += gl - gv; dg[v] += gv - gl
      if (gl > gv) pts[l] += 3; else if (gl < gv) pts[v] += 3; else { pts[l]++; pts[v]++ }
      if (p.numero === siguiente) salio.push(gl > gv ? 0 : gl < gv ? 2 : 1)
    })
    orden.sort((a, b) => pts[b] - pts[a] || dg[b] - dg[a] || gf[b] - gf[a] || a - b)
    for (let k = 0; k < 8; k++) entra[orden[k]]++
    lider[orden[0]]++
    if (yo !== undefined) {
      const pasa = orden.indexOf(yo) < 8 ? 1 : 0
      const c = porPuntos.get(pts[yo]) || [0, 0]
      c[0]++; c[1] += pasa; porPuntos.set(pts[yo], c)
      salio.forEach((r, k) => { efecto[k][r][0]++; efecto[k][r][1] += pasa })
    }
  }
  const pct = n => n / veces * 100
  return {
    equipos: ids.map((id, i) => ({ team: LIGA_MX_TEAMS[i], entra: pct(entra[i]), lider: pct(lider[i]), pts: ini.pts[i] })).sort((a, b) => b.entra - a.entra || b.pts - a.pts),
    faltan: faltan.length, siguiente: Number.isFinite(siguiente) ? siguiente : null, porPuntos,
    efecto: proximos.map((f, k) => ({ p: f.p, casos: efecto[k] })),
  }
}

const clubes = Object.fromEntries(LIGA_MX_TEAMS.map(t => [t.id, t.name]))
const pl = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`

/** Explica en palabras qué le falta a un equipo para entrar a los primeros ocho. */
export function queNecesita(torneo, equipo, sim) {
  const tabla = calculateStandings(torneo.jornadas)
  const yo = tabla.find(s => s.team.id === equipo)
  if (!yo) return null
  const restan = {}
  todos(torneo).filter(p => !jugado(p)).forEach(p => { restan[p.localId] = (restan[p.localId] || 0) + 1; restan[p.visitanteId] = (restan[p.visitanteId] || 0) + 1 })
  const mios = restan[equipo] || 0
  const maximo = s => s.pts + 3 * (restan[s.team.id] || 0)
  const otros = tabla.filter(s => s !== yo)
  const nombre = clubes[equipo]
  const terminado = !Object.keys(restan).length
  if (terminado) return { frase: `${nombre} terminó en el lugar ${tabla.indexOf(yo) + 1}${tabla.indexOf(yo) < 8 ? ' y clasificó' : ' y quedó fuera'}.`, ayudas: [] }
  if (otros.filter(s => maximo(s) >= yo.pts).length < 8) return { frase: `${nombre} ya está entre los primeros ocho, pase lo que pase.`, ayudas: [] }
  if (otros.filter(s => s.pts > maximo(yo)).length >= 8) return { frase: `${nombre} ya no puede alcanzar los primeros ocho.`, ayudas: [] }

  // Puntos con los que entró en al menos 9 de cada 10 simulaciones
  const meta = [...sim.porPuntos.entries()].filter(([, [n]]) => n >= 15).sort((a, b) => a[0] - b[0]).find(([, [n, si]]) => si / n >= 0.9)?.[0]
  let frase
  if (mios === 0) frase = `${nombre} ya jugó todos sus partidos y depende de otros resultados.`
  else if (meta === undefined) frase = `${nombre} tiene que ganar casi todo lo que le queda (${pl(mios, 'partido', 'partidos')}) y esperar ayuda.`
  else {
    const faltan = Math.max(0, meta - yo.pts)
    frase = faltan ? `A ${nombre} le ${faltan === 1 ? 'falta' : 'faltan'} ${pl(faltan, 'punto', 'puntos')} de ${mios * 3} posibles para entrar casi seguro: con ${meta} entró en al menos 9 de cada 10 simulaciones.`
      : `A ${nombre} le bastan casi siempre los ${yo.pts} puntos que ya tiene.`
  }
  const total = sim.equipos.find(e => e.team.id === equipo).entra / 100
  const texto = (p, r) => (r === 1 ? `que empaten ${clubes[p.localId]} y ${clubes[p.visitanteId]}` : r === 0 ? `que ${clubes[p.localId]} le gane a ${clubes[p.visitanteId]}` : `que ${clubes[p.visitanteId]} le gane a ${clubes[p.localId]}`)
  const ayudas = sim.efecto.filter(e => ![e.p.localId, e.p.visitanteId].includes(equipo)).map(({ p, casos }) => {
    const mejor = casos.map(([n, si], r) => ({ r, sube: n >= 150 ? (si / n - total) * 100 : -99 })).sort((a, b) => b.sube - a.sube)[0]
    return { id: p.id, sube: mejor.sube, texto: texto(p, mejor.r) }
  }).filter(a => a.sube >= 1.5).sort((a, b) => b.sube - a.sube).slice(0, 3)
  return { frase, ayudas }
}
