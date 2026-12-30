import { comenzo, puntosDe } from './pronosticos.js'

/* Reglas de la quiniela. Las usan el servidor, que es quien decide, y la app. */
export const REACCIONES = ['👍', '👏', '😂', '🔥', '😮', '😢']
export const MAX_COMENTARIO = 280
const MAX_GOLES = 99

/** Un partido se identifica por jornada y equipos: los id cambian de una cuenta a otra. */
export const claveDe = (numero, p) => `${numero}-${p.localId}-${p.visitanteId}`

/** Todos los partidos del torneo por clave. `oficial` indica que el resultado lo publicó el administrador. */
export function partidosDe(torneo, conResultados = false) {
  const m = new Map()
  for (const j of torneo?.jornadas || []) for (const p of j.partidos) {
    const jugado = !!(conResultados && p.jugado)
    m.set(claveDe(j.numero, p), {
      clave: claveDe(j.numero, p), numero: j.numero, localId: p.localId, visitanteId: p.visitanteId, fecha: p.fecha, hora: p.hora, estadio: p.estadio,
      jugado, golesLocal: jugado ? p.golesLocal : null, golesVisitante: jugado ? p.golesVisitante : null, oficial: jugado,
    })
  }
  return m
}

/** Ya no se puede pronosticar: empezó o tiene resultado oficial. */
export const cerrado = (p, ahora = Date.now()) => p.oficial || comenzo(p, ahora)

/** Completa con los resultados que capturó quien creó el grupo. Los oficiales mandan y uno futuro no cuenta. */
export function conResultadosDe(partidos, torneo, ahora = Date.now()) {
  const suyos = partidosDe(torneo, true)
  return new Map([...partidos].map(([k, p]) => {
    const s = suyos.get(k)
    return [k, !p.jugado && s?.jugado && cerrado(p, ahora) ? { ...p, jugado: true, golesLocal: s.golesLocal, golesVisitante: s.golesVisitante } : p]
  }))
}

const gol = n => Number.isInteger(n) && n >= 0 && n <= MAX_GOLES

/**
 * Une los pronósticos que llegan con los guardados. Solo entran los de partidos abiertos,
 * y entre dos versiones gana la escrita más tarde. Sin marcador ({ t }) significa borrado.
 */
export function unirPronosticos(guardados = {}, nuevos = {}, partidos, ahora = Date.now()) {
  const r = { ...guardados }
  let cambios = 0, cerrados = 0
  for (const [k, x] of Object.entries(nuevos)) {
    const p = partidos.get(k)
    if (!p || !x || typeof x !== 'object') continue
    const t = Math.min(ahora, Math.max(0, Number(x.t) || 0))
    const vacio = x.l == null && x.v == null
    if (!vacio && !(gol(x.l) && gol(x.v))) continue
    const antes = r[k]
    if (antes && (antes.t || 0) >= t) continue
    if (cerrado(p, ahora)) { cerrados++; continue }
    r[k] = vacio ? { t } : { l: x.l, v: x.v, t }
    cambios++
  }
  return { pronosticos: r, cambios, cerrados }
}

const tiene = x => x && x.l != null

/** Tabla de la quiniela. `jugadores`: [{ uid, nombre, pr }]. Los empates comparten lugar. */
export function tablaQuiniela(partidos, jugadores, numero) {
  const jugados = [...partidos.values()].filter(p => p.jugado)
  const filas = jugadores.map(({ uid, nombre, pr = {} }) => {
    const f = { uid, nombre, puntos: 0, exactos: 0, aciertos: 0, contados: 0, jornada: 0 }
    for (const p of jugados) {
      if (!tiene(pr[p.clave])) continue
      const n = puntosDe(p, pr[p.clave])
      f.contados++; f.puntos += n
      if (n === 3) f.exactos++
      if (n) f.aciertos++
      if (p.numero === numero) f.jornada += n
    }
    return f
  }).sort((a, b) => b.puntos - a.puntos || b.exactos - a.exactos || b.aciertos - a.aciertos || a.nombre.localeCompare(b.nombre, 'es'))
  filas.forEach((f, i) => {
    const a = filas[i - 1]
    f.lugar = a && a.puntos === f.puntos && a.exactos === f.exactos && a.aciertos === f.aciertos ? a.lugar : i + 1
  })
  return filas
}

/** Lo que ve una persona de cada partido: los pronósticos ajenos aparecen hasta que se cierra. */
export function vistaPartido(p, jugadores, yo, ahora = Date.now()) {
  const abierto = !cerrado(p, ahora)
  const { oficial, ...datos } = p
  const con = jugadores.filter(j => tiene(j.pr?.[p.clave]))
  return {
    ...datos, abierto, van: con.length,
    pronosticos: con.filter(j => !abierto || j.uid === yo).map(j => {
      const { l, v } = j.pr[p.clave]
      return { uid: j.uid, l, v, puntos: p.jugado ? puntosDe(p, { l, v }) : null }
    }),
  }
}

/** Pronósticos personales de un torneo, listos para enviarse. */
export function paraEnviar(torneo, ahora = Date.now()) {
  const pr = torneo?.pronosticos || {}
  return Object.fromEntries((torneo?.jornadas || []).flatMap(j => j.partidos.filter(p => pr[p.id] && !comenzo(p, ahora)).map(p => [claveDe(j.numero, p), { l: pr[p.id].l, v: pr[p.id].v, t: pr[p.id].t || 1 }])))
}
