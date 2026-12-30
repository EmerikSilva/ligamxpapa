import { getTeamById } from '../data/teams.js'
import { igual } from './combinar.js'

/* Cada entrada guarda solo lo necesario para volver atrás. Van dentro de los datos de la cuenta. */
const MAX = 40
const MAX_TORNEOS = 5
const nombre = x => getTeamById(x)?.name || x
const partidos = t => new Map((t.jornadas || []).flatMap(j => j.partidos.map(p => [String(p.id), { jornadaId: j.id, p }])))
const versus = p => `${nombre(p.localId)} vs ${nombre(p.visitanteId)}`
const marcador = p => `${nombre(p.localId)} ${p.golesLocal}-${p.golesVisitante} ${nombre(p.visitanteId)}`

function deTorneo(a, d) {
  if (a === d) return null
  const cambio = {}
  const textos = []
  const antes = partidos(a), despues = partidos(d)
  const jornadasDespues = new Set((d.jornadas || []).map(j => String(j.id)))
  const borradas = (a.jornadas || []).filter(j => !jornadasDespues.has(String(j.id)))
  if (borradas.length) { cambio.jornadas = borradas; textos.push(borradas.length === 1 ? `Se borró la jornada ${borradas[0].numero}` : `Se borraron ${borradas.length} jornadas`) }

  const editados = [], quitados = []
  antes.forEach((x, id) => {
    const y = despues.get(id)
    if (!y) { if (jornadasDespues.has(String(x.jornadaId))) quitados.push(x) } else if (x.p !== y.p && !igual(x.p, y.p)) editados.push([x, y])
  })
  if (quitados.length) { cambio.quitados = quitados; textos.push(quitados.length === 1 ? `Se borró ${versus(quitados[0].p)}` : `Se borraron ${quitados.length} partidos`) }
  if (editados.length) {
    cambio.editados = editados.map(([x]) => x)
    const [x, y] = editados[0]
    textos.push(editados.length > 1 ? `Cambiaron ${editados.length} partidos` : y.p.jugado ? marcador(y.p) : x.p.jugado ? `Se quitó el resultado ${marcador(x.p)}` : `Cambió ${versus(y.p)}`)
  }
  const cc = (a.concacaf || []).filter(p => !igual(p, d.concacaf?.find(q => q.id === p.id)))
  if (cc.length) { cambio.concacaf = cc; textos.push(`Concacaf: ${nombre(cc[0].local)} vs ${nombre(cc[0].visitante)}`) }
  if (!igual(a.liguilla, d.liguilla)) { cambio.liguilla = a.liguilla; textos.push(a.liguilla?.active && !d.liguilla?.active ? 'Se reinició la Liguilla' : 'Cambió la Liguilla') }
  if (a.nombre !== d.nombre) { cambio.nombre = a.nombre; textos.push(`${a.nombre} ahora se llama ${d.nombre}`) }
  return textos.length ? { torneoId: a.id, torneo: d.nombre, cambio, texto: textos.join('. ') } : null
}

let contador = 0
/** Compara antes y después, y devuelve los datos nuevos con la entrada añadida (si hubo algo que deshacer). */
export function registrar(antes, despues) {
  const nuevas = []
  for (const t of antes.torneos) {
    const d = despues.torneos.find(x => x.id === t.id)
    if (!d) nuevas.push({ torneoId: t.id, torneo: t.nombre, borrado: t, texto: `Se borró el torneo ${t.nombre}` })
    else { const e = deTorneo(t, d); if (e) nuevas.push(e) }
  }
  if (!nuevas.length) return { datos: despues, entrada: null }
  const con = nuevas.map(e => ({ id: `h${Date.now()}-${++contador}-${Math.random().toString(36).slice(2, 6)}`, ts: Date.now(), ...e }))
  return { datos: { ...despues, historial: recortar([...con, ...(despues.historial || [])]) }, entrada: con[0] }
}

export function recortar(h = []) {
  let torneos = 0
  return [...h].sort((a, b) => b.ts - a.ts).filter(e => !e.borrado || ++torneos <= MAX_TORNEOS).slice(0, MAX)
}

/** Devuelve los datos sin ese cambio. No toca nada más de lo que se haya hecho después. */
export function deshacer(datos, id) {
  const e = datos.historial?.find(x => x.id === id)
  if (!e) return datos
  if (e.borrado) return datos.torneos.some(t => t.id === e.torneoId) ? datos : { ...datos, torneos: [...datos.torneos, e.borrado], torneoActualId: datos.torneoActualId || e.torneoId }
  const c = e.cambio
  const editados = new Map((c.editados || []).map(x => [String(x.p.id), x.p]))
  return {
    ...datos,
    torneos: datos.torneos.map(t => {
      if (t.id !== e.torneoId) return t
      const actuales = new Set(t.jornadas.map(j => String(j.id)))
      const jornadas = [...t.jornadas, ...(c.jornadas || []).filter(j => !actuales.has(String(j.id)))].map(j => {
        const faltan = (c.quitados || []).filter(x => String(x.jornadaId) === String(j.id) && !j.partidos.some(p => String(p.id) === String(x.p.id))).map(x => x.p)
        return { ...j, partidos: [...j.partidos.map(p => editados.get(String(p.id)) || p), ...faltan] }
      })
      return {
        ...t, jornadas,
        ...(c.nombre ? { nombre: c.nombre, season: c.nombre } : {}),
        ...(c.liguilla ? { liguilla: c.liguilla } : {}),
        ...(c.concacaf ? { concacaf: t.concacaf.map(p => c.concacaf.find(q => q.id === p.id) || p) } : {}),
      }
    }),
  }
}
