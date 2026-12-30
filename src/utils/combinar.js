/*
 * Combina los cambios de dos dispositivos que partieron de los mismos datos (base).
 * Lo que solo cambió uno se conserva; si ambos cambiaron lo mismo, gana lo local,
 * que es lo que la persona acaba de hacer.
 */
const esObjeto = x => x !== null && typeof x === 'object' && !Array.isArray(x)
export const igual = (a, b) => {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igual(x, b[i]))
  if (!esObjeto(a) || !esObjeto(b)) return false
  const k = Object.keys(a)
  return k.length === Object.keys(b).length && k.every(x => Object.hasOwn(b, x) && igual(a[x], b[x]))
}

// Campos que solo tienen sentido juntos: un marcador no se arma con goles de dos dispositivos
const MARCADOR = ['jugado', 'golesLocal', 'golesVisitante', 'incidencias']
const marcadorDe = (o = {}) => ({
  jugado: !!o.jugado, golesLocal: o.golesLocal ?? null, golesVisitante: o.golesVisitante ?? null,
  ...(o.incidencias?.length ? { incidencias: o.incidencias } : {}),
})

function objeto(base, local, remoto) {
  if ('idaHome' in local) return local // cruce de Liguilla: se toma completo
  const r = {}
  const b = esObjeto(base) ? base : {}
  for (const k of new Set([...Object.keys(remoto), ...Object.keys(local)])) {
    const v = valor(b[k], local[k], remoto[k])
    if (v !== undefined) r[k] = v
  }
  if ('golesLocal' in local) {
    MARCADOR.forEach(k => delete r[k])
    const [mb, ml, mr] = [b, local, remoto].map(marcadorDe)
    Object.assign(r, igual(mb, ml) ? mr : ml)
  }
  return r
}

const identidad = x => (x.localId ? `${x.localId}-${x.visitanteId}` : x.partidos ? `J${x.numero}` : null)

function lista(base, local, remoto) {
  const conId = [local, remoto].every(l => l.every(x => esObjeto(x) && x.id != null))
  if (!conId) return [...local, ...remoto].every(x => typeof x === 'string') ? [...new Set([...remoto, ...local])] : local
  const b = Array.isArray(base) ? base : []
  const por = l => new Map(l.map(x => [String(x.id), x]))
  const [mb, ml] = [por(b), por(local)]
  const r = []
  const usados = new Set()
  const sueltos = []
  for (const x of remoto) {
    const id = String(x.id)
    const antes = mb.get(id)
    let mio = ml.get(id)
    if (!antes) {
      // Nuevo en el otro dispositivo: se busca por equipos o número, porque el id pudo repetirse
      const clave = identidad(x)
      if (clave && !(mio && identidad(mio) === clave)) mio = local.find(y => !mb.has(String(y.id)) && identidad(y) === clave)
      if (mio) usados.add(String(mio.id))
      r.push(mio ? { ...objeto({}, mio, x), id: x.id } : x)
    } else if (mio) { usados.add(id); r.push(valor(antes, mio, x)) }
    else if (!igual(antes, x)) r.push(x) // aquí se borró, pero allá cambió: se conserva
  }
  for (const x of local) {
    const id = String(x.id)
    if (usados.has(id)) continue
    const antes = mb.get(id)
    if (!antes || !igual(antes, x)) sueltos.push(x)
  }
  let max = Math.max(0, ...[...r, ...local].map(x => (typeof x.id === 'number' ? x.id : 0)))
  const ocupados = new Set(r.map(x => String(x.id)))
  sueltos.forEach(x => r.push(ocupados.has(String(x.id)) && typeof x.id === 'number' ? { ...x, id: ++max } : x))
  return r
}

function valor(base, local, remoto) {
  if (igual(local, remoto) || igual(base, remoto)) return local
  if (igual(base, local)) return remoto
  if (local === undefined || remoto === undefined) return local ?? remoto
  if (Array.isArray(local) && Array.isArray(remoto)) return lista(base, local, remoto)
  if (esObjeto(local) && esObjeto(remoto)) return objeto(base, local, remoto)
  return local
}

export function combinar(base, local, remoto) {
  const r = valor(base, local, remoto)
  if (!Array.isArray(r?.torneos)) return r
  const torneos = r.torneos.map(t => {
    const mayor = l => Math.max(0, ...l.map(x => Number(x.id) || 0)) + 1
    const j = t.jornadas || []
    return { ...t, _nj: Math.max(t._nj || 1, mayor(j)), _np: Math.max(t._np || 1, mayor(j.flatMap(x => x.partidos))) }
  })
  return { ...r, torneos, torneoActualId: torneos.some(t => t.id === r.torneoActualId) ? r.torneoActualId : torneos[0]?.id || null }
}
