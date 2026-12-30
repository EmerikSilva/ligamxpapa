import { useMemo, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import Dificultad from '../ui/Dificultad'
import CaraACara from '../analisis/CaraACara'
import Partido from '../calendario/Partido'
import ResultadoModal from '../modals/ResultadoModal'
import { getTeamById, LIGA_MX_TEAMS_ALPHA } from '../../data/teams'
import { calculateStandings } from '../../utils/standings'
import { agruparPorDia, fmt, hoy } from '../../utils/calendario'
import { estadisticas } from '../../utils/estadisticas'
import { fuerza, queNecesita } from '../../utils/proyeccion'
import { useSimulacion } from '../../hooks/useSimulacion'
import { useApp } from '../../context/AppContext'

const NOMBRE_RACHA = { W: ['victoria seguida', 'victorias seguidas'], D: ['empate seguido', 'empates seguidos'], L: ['derrota seguida', 'derrotas seguidas'] }

export default function EquiposTab({ isActive, param }) {
  const { currentTorneo, ajustes, guardarResultado } = useApp()
  const [resultado, setResultado] = useState(null)
  const team = getTeamById(param) || getTeamById(ajustes.equipo) || LIGA_MX_TEAMS_ALPHA[0]
  const sim = useSimulacion(currentTorneo, team.id, isActive)
  const d = useMemo(() => {
    if (!currentTorneo) return null
    const j = currentTorneo.jornadas
    const de = t => t.find(s => s.team.id === team.id)
    const tabla = calculateStandings(j)
    const partidos = Object.values(agruparPorDia(currentTorneo, 'liga', team.id)).flatMap(x => x.liga).sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))
    return {
      tabla, partidos, general: de(tabla), casa: de(calculateStandings(j, 'local')), fuera: de(calculateStandings(j, 'visitante')),
      fuerza: fuerza(currentTorneo).findIndex(f => f.team.id === team.id) + 1,
      goleo: estadisticas(currentTorneo).goleo.filter(g => g.equipo === team.id).slice(0, 5),
    }
  }, [currentTorneo, team.id])
  if (!isActive) return null
  if (!d) return <div id="tab-equipos" className="modulo-estado"><p>Crea un torneo desde Gestionar para empezar.</p></div>

  const { general: g } = d
  const pos = d.tabla.indexOf(g) + 1
  const ultimo = g.form.at(-1)
  let racha = 0
  while (racha < g.form.length && g.form[g.form.length - 1 - racha] === ultimo) racha++
  const proximos = d.partidos.filter(p => !p.jugado).slice(0, 5)
  const necesita = sim && queNecesita(currentTorneo, team.id, sim)
  const hoyStr = hoy()

  return (
    <div id="tab-equipos">
      <div className="section-header">
        <h2 className="section-title equipo-titulo"><LogoImg key={team.id} team={team} size="lg" />{team.name}</h2>
        <select className="form-input form-input-sm cal-equipo" aria-label="Equipo" value={team.id} onChange={e => { window.location.hash = `/equipos/${e.target.value}` }}>
          {LIGA_MX_TEAMS_ALPHA.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      <div className="inicio-rejilla">
        <section className="panel">
          <h3>En el torneo</h3>
          {g.pj ? (
            <dl className="numeros">
              <div><dt>Lugar</dt><dd>{pos}°</dd></div><div><dt>Puntos</dt><dd>{g.pts}</dd></div><div><dt>Goles</dt><dd>{g.gf}-{g.gc}</dd></div>
              <div className="ancho"><dt>Racha</dt><dd>{racha === 5 ? '5 o más' : racha} {NOMBRE_RACHA[ultimo][racha === 1 ? 0 : 1]}, fuerza n.º {d.fuerza} de 18</dd></div>
            </dl>
          ) : <p className="cal-vacio">Todavía no juega en este torneo.</p>}
        </section>
        <section className="panel">
          <h3>En casa y fuera</h3>
          {[['De local', d.casa], ['De visitante', d.fuera]].map(([t, s]) => {
            const pct = s.pj ? Math.round(s.pts / (s.pj * 3) * 100) : 0
            return (
              <div key={t} className="barra-dato">
                <span>{t}</span><strong>{s.pj ? `${pct}% de los puntos` : 'Sin partidos'}</strong>
                <span className="barra"><i style={{ width: `${pct}%` }} /></span>
                <small>Ganó {s.g}, empató {s.e}, perdió {s.p}</small>
              </div>
            )
          })}
        </section>
      </div>

      <section className="panel">
        <h3>Próximos rivales</h3>
        {proximos.length ? <ul className="rivales">{proximos.map(p => {
          const casa = p.localId === team.id
          const rival = getTeamById(casa ? p.visitanteId : p.localId)
          return <li key={p.id}><LogoImg team={rival} /><span><strong>{rival.name}</strong><small>{casa ? 'En casa' : 'De visita'}, {fmt(p.fecha, { day: 'numeric', month: 'short' })}</small></span><Dificultad tabla={d.tabla} p={p} equipo={team.id} /></li>
        })}</ul> : <p className="cal-vacio">No quedan partidos programados.</p>}
        {necesita && <p className="necesita">{necesita.frase}</p>}
      </section>

      <CaraACara key={team.id} equipo={team.id} sugerido={proximos[0] && (proximos[0].localId === team.id ? proximos[0].visitanteId : proximos[0].localId)} />

      {d.goleo.length > 0 && <section className="panel"><h3>Sus goleadores</h3><ol className="lista-simple">{d.goleo.map(x => <li key={x.id}><span>{x.jugador}</span><strong>{x.goles}</strong></li>)}</ol></section>}

      <section className="panel">
        <h3>Todos sus partidos</h3>
        {d.partidos.length ? d.partidos.map(p => <Partido key={p.id} p={p} hoyStr={hoyStr} onAbrir={x => setResultado({ jornadaId: x.jornadaId, partidoId: x.id })} conFecha tabla={d.tabla} equipo={team.id} />)
          : <p className="cal-vacio">Este torneo no tiene partidos con fecha.</p>}
      </section>
      {resultado && <ResultadoModal isOpen {...resultado} onClose={() => setResultado(null)}
        onSaved={(jornadaId, partidoId, update, seguir) => { guardarResultado(jornadaId, partidoId, update); if (seguir) setResultado({ jornadaId, partidoId }) }} />}
    </div>
  )
}
