import { useMemo } from 'react'
import { esGol, golesDe, jugadoresDe, TIPOS } from '../../utils/estadisticas'

/** Goles y tarjetas de un partido. */
export default function IncidenciasEditor({ torneo, local, visitante, valor, onChange, marcador }) {
  const sugeridos = useMemo(() => ({ [local.id]: jugadoresDe(torneo, local.id), [visitante.id]: jugadoresDe(torneo, visitante.id) }), [torneo, local.id, visitante.id])
  const cambiar = (i, c) => onChange(valor.map((x, k) => (k === i ? { ...x, ...c } : x)))
  const agregar = tipo => onChange([...valor, { tipo, equipo: valor.at(-1)?.equipo || local.id, jugador: '', asistencia: '', minuto: '' }])
  const g = golesDe(valor, local.id)
  const difiere = valor.some(esGol) && (g.local !== marcador[0] || g.visitante !== marcador[1])
  return (
    <details className="incidencias" open={valor.length > 0}>
      <summary>Goles y tarjetas{valor.length ? ` (${valor.length})` : ''}</summary>
      {Object.entries(sugeridos).map(([id, l]) => <datalist key={id} id={`jug-${id}`}>{l.map(j => <option key={j} value={j} />)}</datalist>)}
      {valor.map((x, i) => (
        <div key={i} className="incidencia">
          <select className="form-input form-input-sm" aria-label="Tipo" value={x.tipo} onChange={e => cambiar(i, { tipo: e.target.value })}>
            {TIPOS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}
          </select>
          <select className="form-input form-input-sm" aria-label="Equipo del jugador" value={x.equipo} onChange={e => cambiar(i, { equipo: e.target.value })}>
            {[local, visitante].map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button type="button" className="btn btn-sm btn-danger-ghost" aria-label="Quitar" onClick={() => onChange(valor.filter((_, k) => k !== i))}>Quitar</button>
          <input className="form-input form-input-sm" placeholder="Jugador" aria-label="Jugador" maxLength={60} list={`jug-${x.equipo}`} value={x.jugador} onChange={e => cambiar(i, { jugador: e.target.value })} />
          {x.tipo === 'gol' && <input className="form-input form-input-sm" placeholder="Asistencia (opcional)" aria-label="Asistencia" maxLength={60} list={`jug-${x.equipo}`} value={x.asistencia || ''} onChange={e => cambiar(i, { asistencia: e.target.value })} />}
          <input className="form-input form-input-sm minuto" type="number" min="1" max="130" placeholder="Min" aria-label="Minuto" value={x.minuto ?? ''} onChange={e => cambiar(i, { minuto: e.target.value })} />
        </div>
      ))}
      {difiere && <p className="incidencia-nota">Los goles anotados aquí suman {g.local}-{g.visitante}, distinto del marcador.</p>}
      <div className="ajuste-botones inicio-izq">
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => agregar('gol')}>Agregar gol</button>
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => agregar('amarilla')}>Agregar tarjeta</button>
      </div>
    </details>
  )
}
