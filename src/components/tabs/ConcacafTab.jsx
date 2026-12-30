import { useState } from 'react'
import Partido from '../calendario/Partido'
import ConcacafModal from '../modals/ConcacafModal'
import { getTeamById } from '../../data/teams'
import { esClausura2027 } from '../../data/clausura2027'
import { fmt, hoy, partidosConcacaf } from '../../utils/calendario'
import { useApp } from '../../context/AppContext'

export default function ConcacafTab({ isActive }) {
  const { currentTorneo, torneoData, setTorneoActual } = useApp()
  const [equipo, setEquipo] = useState('')
  const [abierto, setAbierto] = useState(null)
  if (!isActive) return null

  const todos = partidosConcacaf(currentTorneo)
  const clausura = torneoData.torneos.find(esClausura2027)
  if (!todos.length) {
    return (
      <div id="tab-concacaf">
        <div className="section-header"><h2 className="section-title">Concacaf Champions Cup</h2></div>
        <div className="modulo-estado">
          <p>{currentTorneo?.nombre || 'Este torneo'} no tiene partidos de Concacaf.</p>
          {clausura && <button className="btn btn-primary" onClick={() => setTorneoActual(clausura.id)}>Usar {clausura.nombre}</button>}
        </div>
      </div>
    )
  }

  const hoyStr = hoy()
  const clubes = [...new Set(todos.flatMap(p => p.equipos))].map(getTeamById).filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const partidos = equipo ? todos.filter(p => p.equipos.includes(equipo)) : todos
  const porDefinir = (currentTorneo.eventos || []).filter(e => e.tipo === 'concacaf' && !/^(Primera|Octavos)/.test(e.nombre))
  const partido = currentTorneo.concacaf.find(p => p.id === abierto)

  return (
    <div id="tab-concacaf">
      <div className="section-header">
        <h2 className="section-title">Concacaf Champions Cup</h2>
        <select className="form-input form-input-sm cal-equipo" aria-label="Filtrar por equipo" value={equipo} onChange={e => setEquipo(e.target.value)}>
          <option value="">Los {clubes.length} clubes mexicanos</option>
          {clubes.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      {[...new Set(partidos.map(p => p.ronda))].map(ronda => (
        <section key={ronda} className="cal-detalle">
          <h3>{ronda}</h3>
          {partidos.filter(p => p.ronda === ronda).map(p => <Partido key={p.id} p={p} hoyStr={hoyStr} onAbrir={x => setAbierto(x.id)} conFecha />)}
        </section>
      ))}

      <section className="cal-detalle">
        <h3>Rondas por definirse</h3>
        {porDefinir.map(e => (
          <p key={e.id} className="cal-evento concacaf">{e.nombre}
            <small>{fmt(e.desde, { day: 'numeric', month: 'short' })} al {fmt(e.hasta, { day: 'numeric', month: 'short' })}</small>
          </p>
        ))}
      </section>

      {partido && <ConcacafModal key={abierto} partido={partido} onClose={() => setAbierto(null)} />}
    </div>
  )
}
