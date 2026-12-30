import { useMemo, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import Segmento from '../ui/Segmento'
import { getTeamById } from '../../data/teams'
import { calculateStandings } from '../../utils/standings'
import { conSupuestos, fuerza, marcadorAlAzar, queNecesita } from '../../utils/proyeccion'
import { useSimulacion } from '../../hooks/useSimulacion'
import { useApp } from '../../context/AppContext'

const VISTAS = [['simulador', 'Simulador'], ['probabilidad', 'Probabilidad'], ['fuerza', 'Fuerza']]
const corto = id => getTeamById(id)?.name
const pct = n => (n === 0 ? '0%' : n === 100 ? '100%' : n < 1 ? '<1%' : n > 99 ? '>99%' : `${Math.round(n)}%`)

export default function SimuladorTab({ isActive }) {
  const { currentTorneo } = useApp()
  const [vista, setVista] = useState('simulador')
  if (!isActive) return null
  if (!currentTorneo?.jornadas.length) return <div id="tab-simulador" className="modulo-estado"><p>Este torneo todavía no tiene jornadas.</p></div>
  const Vista = { simulador: Simulador, probabilidad: Probabilidad, fuerza: Fuerza }[vista]
  return (
    <div id="tab-simulador">
      <div className="section-header"><h2 className="section-title">Simulador de Liguilla</h2><Segmento opciones={VISTAS} valor={vista} onChange={setVista} etiqueta="Vista" /></div>
      <Vista key={currentTorneo.id} torneo={currentTorneo} />
    </div>
  )
}

function Simulador({ torneo }) {
  const { ajustes } = useApp()
  const [supuestos, setSupuestos] = useState({})
  const pendientes = useMemo(() => torneo.jornadas.filter(j => j.partidos.some(p => !p.jugado)).sort((a, b) => a.numero - b.numero), [torneo])
  const [elegida, setNumero] = useState(null)
  const jornada = pendientes.find(j => j.numero === elegida) || pendientes[0]
  const real = useMemo(() => calculateStandings(torneo.jornadas), [torneo])
  const tabla = useMemo(() => calculateStandings(conSupuestos(torneo.jornadas, supuestos)), [torneo, supuestos])
  const poner = (id, lado, v) => setSupuestos(s => { const x = [...(s[id] || ['', ''])]; x[lado] = v === '' ? '' : Math.min(99, Math.max(0, Math.trunc(Number(v)))); return { ...s, [id]: x } })
  function llenar(jornadas) {
    const f = marcadorAlAzar(torneo)
    setSupuestos(s => ({ ...s, ...Object.fromEntries(jornadas.flatMap(j => j.partidos).filter(p => !p.jugado && !(s[p.id]?.[0] !== undefined && s[p.id][0] !== '' && s[p.id][1] !== '')).map(p => [p.id, f(p)])) }))
  }
  const usados = Object.values(supuestos).filter(s => s[0] !== '' && s[1] !== '').length
  const cruces = [[0, 7], [1, 6], [2, 5], [3, 4]]

  return (
    <>
      <p className="modulo-intro">Escribe marcadores para los partidos que faltan y mira cómo quedaría todo. Tus resultados reales no cambian.</p>
      <div className="sim-rejilla">
        <section className="panel">
          <h3>Partidos que faltan</h3>
          {jornada ? <>
            <div className="sim-controles">
              <select className="form-input form-input-sm" aria-label="Jornada" value={jornada.numero} onChange={e => setNumero(Number(e.target.value))}>
                {pendientes.map(j => <option key={j.id} value={j.numero}>Jornada {j.numero}</option>)}
              </select>
              <button className="btn btn-sm btn-secondary" onClick={() => llenar([jornada])}>Llenar jornada</button>
              <button className="btn btn-sm btn-secondary" onClick={() => llenar(pendientes)}>Llenar todo</button>
              {usados > 0 && <button className="btn btn-sm btn-ghost" onClick={() => setSupuestos({})}>Borrar {usados}</button>}
            </div>
            {jornada.partidos.filter(p => !p.jugado).map(p => (
              <div key={p.id} className="sim-partido">
                <span>{corto(p.localId)} <LogoImg team={getTeamById(p.localId)} /></span>
                {[0, 1].map(l => <input key={l} type="number" inputMode="numeric" min="0" max="99" className="form-input form-input-sm" aria-label={`Goles de ${corto(l ? p.visitanteId : p.localId)}`} value={supuestos[p.id]?.[l] ?? ''} onChange={e => poner(p.id, l, e.target.value)} />)}
                <span><LogoImg team={getTeamById(p.visitanteId)} /> {corto(p.visitanteId)}</span>
              </div>
            ))}
          </> : <p className="cal-vacio">Ya se jugaron todos los partidos.</p>}
        </section>

        <div>
          <section className="panel">
            <h3>Cruces de cuartos</h3>
            <ul className="cruces">{cruces.map(([a, b]) => <li key={a}><span><b>{a + 1}</b><LogoImg key={tabla[a].team.id} team={tabla[a].team} />{tabla[a].team.name}</span><span><b>{b + 1}</b><LogoImg key={tabla[b].team.id} team={tabla[b].team} />{tabla[b].team.name}</span></li>)}</ul>
          </section>
          <section className="panel">
            <h3>Tabla {usados ? 'simulada' : 'actual'}</h3>
            <ol className="sim-tabla">{tabla.map((s, i) => {
              const cambio = real.findIndex(r => r.team.id === s.team.id) - i
              return <li key={s.team.id} className={`${i < 8 ? 'dentro' : ''}${s.team.id === ajustes.equipo ? ' mio' : ''}`}><b>{i + 1}</b><LogoImg team={s.team} /><span>{s.team.name}</span>
                {usados > 0 && cambio !== 0 && <small className={cambio > 0 ? 'sube' : 'baja'}>{cambio > 0 ? `sube ${cambio}` : `baja ${-cambio}`}</small>}<strong>{s.pts}</strong></li>
            })}</ol>
          </section>
        </div>
      </div>
    </>
  )
}

function Probabilidad({ torneo }) {
  const { ajustes } = useApp()
  const sim = useSimulacion(torneo, ajustes.equipo)
  if (!sim) return <p className="modulo-estado">Simulando el resto del torneo…</p>
  const necesita = ajustes.equipo && queNecesita(torneo, ajustes.equipo, sim)
  return (
    <>
      <p className="modulo-intro">Se juegan 3,000 finales de torneo posibles según la fuerza de cada equipo. Es una estimación: con pocos resultados capturados, todos salen parecidos.</p>
      {necesita ? (
        <section className="panel">
          <h3>Qué necesita {corto(ajustes.equipo)}</h3>
          <p>{necesita.frase}</p>
          {necesita.ayudas.length > 0 && <><p className="necesita">En la jornada {sim.siguiente} le ayudaría:</p><ul className="ayudas">{necesita.ayudas.map(a => <li key={a.id}>{a.texto}</li>)}</ul></>}
        </section>
      ) : <p className="modulo-intro">Elige tu equipo en <a href="#/ajustes">Perfil y ajustes</a> para saber qué necesita.</p>}
      <section className="panel">
        <h3>Probabilidad de quedar entre los primeros ocho</h3>
        <ul className="probabilidades">{sim.equipos.map(e => (
          <li key={e.team.id} className={e.team.id === ajustes.equipo ? 'mio' : ''}>
            <LogoImg team={e.team} /><span>{e.team.name}</span><span className="barra"><i style={{ width: `${e.entra}%` }} /></span><strong>{pct(e.entra)}</strong>
          </li>
        ))}</ul>
      </section>
    </>
  )
}

function Fuerza({ torneo }) {
  const { ajustes } = useApp()
  const lista = useMemo(() => fuerza(torneo), [torneo])
  return (
    <>
      <p className="modulo-intro">Todos empiezan en 1500. Ganarle a un rival fuerte, de visita o por varios goles suma más; perder con uno débil resta más.</p>
      <section className="panel">
        <ul className="probabilidades">{lista.map(f => (
          <li key={f.team.id} className={f.team.id === ajustes.equipo ? 'mio' : ''}>
            <LogoImg team={f.team} /><span>{f.team.name}</span><span className="barra"><i style={{ width: `${Math.min(100, Math.max(3, (f.valor - 1250) / 5))}%` }} /></span>
            <strong>{f.valor}{f.cambio !== 0 && <small className={f.cambio > 0 ? 'sube' : 'baja'}> {f.cambio > 0 ? '+' : '−'}{Math.abs(f.cambio)}</small>}</strong>
          </li>
        ))}</ul>
      </section>
    </>
  )
}
