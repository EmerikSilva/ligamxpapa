import { agregarClausura2027, esClausura2027 } from '../data/clausura2027.js'
import { ensureLiguillaFields, initialLiguilla } from './liguilla.js'

const HORARIO = ['fecha', 'hora', 'horaLocal', 'estadio']
const par = p => `${p.localId}-${p.visitanteId}`
const conResultado = p => ({ jugado: true, golesLocal: p.golesLocal, golesVisitante: p.golesVisitante, incidencias: p.incidencias || [] })
const sinResultado = p => ({ ...p, jugado: false, golesLocal: null, golesVisitante: null, incidencias: [] })

function actualizar(t, pub) {
  let nj = t._nj || 1, np = t._np || 1
  const jornadas = [...t.jornadas]
  for (const j of pub.torneo.jornadas) {
    let i = jornadas.findIndex(x => x.numero === j.numero)
    if (i < 0) { i = jornadas.length; jornadas.push({ id: nj++, numero: j.numero, partidos: [] }) }
    const partidos = [...jornadas[i].partidos]
    for (const p of j.partidos) {
      const k = partidos.findIndex(x => par(x) === par(p))
      const resultado = pub.conResultados && p.jugado ? conResultado(p) : null
      if (k < 0) partidos.push({ ...sinResultado(p), id: np++, ...resultado })
      // El horario oficial manda; un resultado que ya capturó la persona no se toca
      else partidos[k] = { ...partidos[k], ...Object.fromEntries(HORARIO.filter(c => p[c] !== undefined).map(c => [c, p[c]])), ...(partidos[k].jugado ? {} : resultado) }
    }
    jornadas[i] = { ...jornadas[i], partidos }
  }
  const concacaf = pub.torneo.concacaf && t.concacaf ? pub.torneo.concacaf.map(p => {
    const mio = t.concacaf.find(x => x.id === p.id)
    return mio?.jugado || !(pub.conResultados && p.jugado) ? { ...p, jugado: !!mio?.jugado, golesLocal: mio?.golesLocal ?? null, golesVisitante: mio?.golesVisitante ?? null } : p
  }) : t.concacaf
  return { ...t, jornadas, ...(concacaf ? { concacaf } : {}), ...(pub.torneo.eventos ? { eventos: pub.torneo.eventos } : {}), _nj: nj, _np: np }
}

/** Aplica los torneos publicados por el administrador. Cada versión se aplica una sola vez por cuenta. */
export function aplicarPublicados(datos, publicados = []) {
  let r = datos
  for (const pub of publicados) {
    const vista = r.publicados?.[pub.torneo.id]
    if (vista >= pub.version) continue
    const mio = r.torneos.find(t => t.id === pub.torneo.id) || (esClausura2027(pub.torneo) && r.torneos.find(esClausura2027))
    let torneos = r.torneos, id = mio?.id
    if (mio) torneos = torneos.map(t => (t === mio ? actualizar(t, pub) : t))
    // Si ya lo tuvo y lo borró, se respeta
    else if (vista || (esClausura2027(pub.torneo) && r.semillas?.includes('clausura-2027'))) id = null
    else {
      id = pub.torneo.id
      torneos = [...torneos, { ...actualizar({ id, nombre: pub.torneo.nombre, season: pub.torneo.nombre, jornadas: [], concacaf: pub.torneo.concacaf && [], liguilla: initialLiguilla() }, pub) }]
    }
    r = { ...r, torneos, publicados: { ...r.publicados, [pub.torneo.id]: pub.version }, ...(pub.activar && !vista && id ? { torneoActualId: id } : {}) }
  }
  return r
}

/** Deja listos los datos de una cuenta: campos nuevos, Clausura 2027 y torneos publicados. Siempre da el mismo resultado. */
export function preparar(datos, publicados) {
  return aplicarPublicados(agregarClausura2027({ ...datos, torneos: (datos?.torneos || []).map(ensureLiguillaFields) }), publicados)
}
