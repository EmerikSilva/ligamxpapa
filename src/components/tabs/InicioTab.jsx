import { useEffect, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import Partido from '../calendario/Partido'
import ResultadoModal from '../modals/ResultadoModal'
import ConcacafModal from '../modals/ConcacafModal'
import { getTeamById } from '../../data/teams'
import { calculateStandings } from '../../utils/standings'
import { agruparPorDia, fmt, hoy } from '../../utils/calendario'
import { fmtHora } from '../../utils/datetime'
import { useApp } from '../../context/AppContext'

const nombre = x => getTeamById(x)?.name || x
const inicio = p => new Date(`${p.fecha}T${p.hora || '00:00'}:00`).getTime()

function Cuenta({ hasta }) {
  const [ahora, setAhora] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30000); return () => clearInterval(t) }, [])
  const min = Math.max(0, Math.ceil((hasta - ahora) / 60000))
  const partes = [[Math.floor(min / 1440), 'días'], [Math.floor(min / 60) % 24, 'horas'], [min % 60, 'min']]
  return <div className="cuenta">{partes.map(([n, t]) => <span key={t}><strong>{n}</strong>{t}</span>)}</div>
}

export default function InicioTab({ isActive }) {
  const { authUser, currentTorneo, ajustes, guardarResultado } = useApp()
  const [resultado, setResultado] = useState(null)
  const [concacafId, setConcacafId] = useState(null)
  if (!isActive) return null
  if (!currentTorneo) return <div id="tab-inicio" className="modulo-estado"><p>Crea un torneo desde Gestionar para empezar.</p></div>

  const hoyStr = hoy()
  const ahora = Date.now()
  const todos = Object.values(agruparPorDia(currentTorneo, 'todo', '')).flatMap(d => [...d.liga, ...d.concacaf]).sort((a, b) => inicio(a) - inicio(b))
  const mio = p => [p.localId, p.visitanteId, ...(p.equipos || [])].includes(ajustes.equipo)
  const futuros = todos.filter(p => !p.jugado && inicio(p) > ahora)
  const proximo = (ajustes.equipo && futuros.find(mio)) || futuros[0]
  const pendientes = todos.filter(p => !p.jugado && p.fecha < hoyStr)
  const tabla = calculateStandings(currentTorneo.jornadas)
  const pos = tabla.findIndex(s => s.team.id === ajustes.equipo)
  const eq = tabla[pos]

  const jugados = currentTorneo.jornadas.flatMap(j => j.partidos).filter(p => p.jugado)
  const goles = jugados.reduce((n, p) => n + p.golesLocal + p.golesVisitante, 0)
  const pct = f => `${Math.round(jugados.filter(f).length / jugados.length * 100)}%`
  const goleada = [...jugados].sort((a, b) => Math.abs(b.golesLocal - b.golesVisitante) - Math.abs(a.golesLocal - a.golesVisitante))[0]

  const abrir = p => (p.jornadaId != null ? setResultado({ jornadaId: p.jornadaId, partidoId: p.id }) : setConcacafId(p.id))
  const cc = currentTorneo.concacaf?.find(p => p.id === concacafId)

  return (
    <div id="tab-inicio">
      <div className="section-header"><h2 className="section-title">Hola, {authUser.name.split(' ')[0]}</h2></div>

      {proximo && (
        <section className="panel proximo">
          <div>
            <h3>{ajustes.equipo && mio(proximo) ? 'Próximo partido de tu equipo' : 'Próximo partido'}</h3>
            <p className="proximo-equipos">
              <LogoImg team={getTeamById(proximo.localId || proximo.local)} size="md" />{nombre(proximo.localId || proximo.local)}
              <span>vs</span>
              <LogoImg team={getTeamById(proximo.visitanteId || proximo.visitante)} size="md" />{nombre(proximo.visitanteId || proximo.visitante)}
            </p>
            <p className="proximo-datos">{[fmt(proximo.fecha, { weekday: 'long', day: 'numeric', month: 'long' }), fmtHora(proximo.hora), proximo.estadio].filter(Boolean).join(', ')}</p>
          </div>
          <Cuenta hasta={inicio(proximo)} />
        </section>
      )}

      <div className="inicio-rejilla">
        <section className="panel">
          <h3>Mi equipo</h3>
          {eq ? (
            <div className="mi-equipo">
              <LogoImg team={eq.team} size="lg" />
              <div><strong>{eq.team.name}</strong>
                <p>{eq.pj ? `${pos + 1}° lugar, ${eq.pts} puntos en ${eq.pj} partidos` : 'Todavía no juega en este torneo'}</p>
                {eq.pj > 0 && <p>{eq.g} ganados, {eq.e} empatados, {eq.p} perdidos</p>}
              </div>
            </div>
          ) : <p className="cal-vacio">Elige tu equipo en <a href="#/ajustes">Perfil y ajustes</a> para seguirlo desde aquí.</p>}
        </section>

        <section className="panel">
          <h3>El torneo en números</h3>
          {jugados.length ? (
            <dl className="numeros">
              <div><dt>Goles por partido</dt><dd>{(goles / jugados.length).toFixed(1)}</dd></div>
              <div><dt>Gana el local</dt><dd>{pct(p => p.golesLocal > p.golesVisitante)}</dd></div>
              <div><dt>Empates</dt><dd>{pct(p => p.golesLocal === p.golesVisitante)}</dd></div>
              <div className="ancho"><dt>Mayor diferencia</dt><dd>{nombre(goleada.localId)} {goleada.golesLocal}-{goleada.golesVisitante} {nombre(goleada.visitanteId)}</dd></div>
            </dl>
          ) : <p className="cal-vacio">Aparecerán cuando captures los primeros resultados.</p>}
        </section>
      </div>

      {pendientes.length > 0 && (
        <section className="panel">
          <h3>Falta capturar {pendientes.length} {pendientes.length === 1 ? 'resultado' : 'resultados'}</h3>
          {pendientes.slice(0, 4).map(p => <Partido key={`${p.jornadaId}-${p.id}`} p={p} hoyStr={hoyStr} onAbrir={abrir} conFecha />)}
          {pendientes.length > 4 && <a className="ver-mas" href="#/calendario">Ver todos en el calendario</a>}
        </section>
      )}

      <section className="panel">
        <h3>Lo que viene</h3>
        {futuros.length
          ? futuros.slice(0, 5).map(p => <Partido key={`${p.jornadaId}-${p.id}`} p={p} hoyStr={hoyStr} onAbrir={abrir} conFecha />)
          : <p className="cal-vacio">No quedan partidos programados.</p>}
      </section>

      {resultado && <ResultadoModal isOpen {...resultado} onClose={() => setResultado(null)}
        onSaved={(jornadaId, partidoId, update, seguir) => { guardarResultado(jornadaId, partidoId, update); if (seguir) setResultado({ jornadaId, partidoId }) }} />}
      {cc && <ConcacafModal key={concacafId} partido={cc} onClose={() => setConcacafId(null)} />}
    </div>
  )
}
