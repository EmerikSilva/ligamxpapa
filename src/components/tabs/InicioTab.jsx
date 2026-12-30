import { useEffect, useState } from 'react'
import Estrenar from '../ajustes/Estrenar'
import LogoImg from '../ui/LogoImg'
import Dificultad from '../ui/Dificultad'
import Partido from '../calendario/Partido'
import ResultadoModal from '../modals/ResultadoModal'
import ConcacafModal from '../modals/ConcacafModal'
import { getTeamById } from '../../data/teams'
import { calculateStandings } from '../../utils/standings'
import { agruparPorDia, fmt, hoy } from '../../utils/calendario'
import { fmtHora } from '../../utils/datetime'
import { estadisticas } from '../../utils/estadisticas'
import { balance } from '../../utils/pronosticos'
import { queNecesita } from '../../utils/proyeccion'
import { ultimaConResultados } from '../../utils/resumen'
import ResumenModal from '../modals/ResumenModal'
import { useSimulacion } from '../../hooks/useSimulacion'
import { useApp } from '../../context/AppContext'

const nombre = x => getTeamById(x)?.name || x
const inicio = p => new Date(`${p.fecha}T${p.hora || '00:00'}:00`).getTime()

/* Bloques de Inicio, en su orden original. mitad = comparten renglón en pantallas anchas. */
const BLOQUES = [
  { id: 'proximo', nombre: 'Próximo partido', visible: true },
  { id: 'equipo', nombre: 'Mi equipo', visible: true, mitad: true },
  { id: 'numeros', nombre: 'El torneo en números', visible: true, mitad: true },
  { id: 'pendientes', nombre: 'Resultados por capturar', visible: true },
  { id: 'viene', nombre: 'Lo que viene', visible: true },
  { id: 'resumen', nombre: 'Resumen de la jornada', visible: true, mitad: true },
  { id: 'pronosticos', nombre: 'Mis pronósticos', visible: true, mitad: true },
  { id: 'primeros', nombre: 'Primeros ocho', visible: false, mitad: true },
  { id: 'goleo', nombre: 'Goleadores', visible: false, mitad: true },
]
const ordenar = guardados => {
  const mios = (guardados || []).map(g => { const b = BLOQUES.find(x => x.id === g.id); return b && { ...b, visible: g.visible } }).filter(Boolean)
  return [...mios, ...BLOQUES.filter(b => !mios.some(m => m.id === b.id))]
}

function Cuenta({ hasta }) {
  const [ahora, setAhora] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30000); return () => clearInterval(t) }, [])
  const min = Math.max(0, Math.ceil((hasta - ahora) / 60000))
  const partes = [[Math.floor(min / 1440), 'días'], [Math.floor(min / 60) % 24, 'horas'], [min % 60, 'min']]
  return <div className="cuenta">{partes.map(([n, t]) => <span key={t}><strong>{n}</strong>{t}</span>)}</div>
}

function Personalizar({ bloques, onCambiar }) {
  const guardar = l => onCambiar(l.map(({ id, visible }) => ({ id, visible })))
  const mover = (i, d) => { const l = [...bloques]; [l[i], l[i + d]] = [l[i + d], l[i]]; guardar(l) }
  return (
    <section className="panel">
      <h3>Personalizar Inicio</h3>
      {bloques.map((b, i) => (
        <div key={b.id} className="ajuste">
          <label className="bloque-nombre"><input type="checkbox" checked={b.visible} onChange={e => guardar(bloques.map(x => (x.id === b.id ? { ...x, visible: e.target.checked } : x)))} /> {b.nombre}</label>
          <span className="ajuste-botones">
            <button className="btn btn-sm btn-secondary" disabled={i === 0} aria-label={`Subir ${b.nombre}`} onClick={() => mover(i, -1)}>Subir</button>
            <button className="btn btn-sm btn-secondary" disabled={i === bloques.length - 1} aria-label={`Bajar ${b.nombre}`} onClick={() => mover(i, 1)}>Bajar</button>
          </span>
        </div>
      ))}
      <button className="btn btn-sm btn-ghost" onClick={() => onCambiar(null)}>Volver al orden original</button>
    </section>
  )
}

export default function InicioTab({ isActive }) {
  const { authUser, currentTorneo, ajustes, setAjuste, guardarResultado } = useApp()
  const [resultado, setResultado] = useState(null)
  const [concacafId, setConcacafId] = useState(null)
  const [editando, setEditando] = useState(false)
  const [resumen, setResumen] = useState(false)
  const sim = useSimulacion(currentTorneo, ajustes.equipo, isActive && !!ajustes.equipo)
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

  const bloques = ordenar(ajustes.inicio)
  const ultima = ultimaConResultados(currentTorneo)
  const necesita = eq && sim && queNecesita(currentTorneo, ajustes.equipo, sim)
  const siguientes = futuros.filter(p => p.jornadaId != null && mio(p)).slice(0, 3)
  const b = balance(currentTorneo)

  const dibujar = {
    proximo: () => proximo && (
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
    ),
    equipo: () => (
      <section className="panel">
          <h3>Mi equipo</h3>
          {eq ? <>
            <a className="mi-equipo" href={`#/equipos/${eq.team.id}`}>
              <LogoImg team={eq.team} size="lg" />
              <div><strong>{eq.team.name}</strong>
                <p>{eq.pj ? `${pos + 1}° lugar, ${eq.pts} puntos en ${eq.pj} partidos` : 'Todavía no juega en este torneo'}</p>
                {eq.pj > 0 && <p>Ganó {eq.g}, empató {eq.e}, perdió {eq.p}</p>}
              </div>
            </a>
            {siguientes.some(p => tabla.some(t => t.pj)) && <ul className="rivales">{siguientes.map(p => { const r = getTeamById(p.localId === ajustes.equipo ? p.visitanteId : p.localId); return <li key={p.id}><LogoImg team={r} /><span>{r.name}, {p.localId === ajustes.equipo ? 'en casa' : 'de visita'}</span><Dificultad tabla={tabla} p={p} equipo={ajustes.equipo} /></li> })}</ul>}
            {necesita && <p className="necesita">{necesita.frase}</p>}
            {necesita?.ayudas.length > 0 && <p className="cal-vacio">Le ayudaría {necesita.ayudas.map(x => x.texto).join('; ')}.</p>}
          </> : <p className="cal-vacio">Elige tu equipo en <a href="#/ajustes">Perfil y ajustes</a> para seguirlo desde aquí.</p>}
        </section>
    ),
    numeros: () => (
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
    ),
    pendientes: () => pendientes.length > 0 && (
      <section className="panel">
          <h3>Falta capturar {pendientes.length} {pendientes.length === 1 ? 'resultado' : 'resultados'}</h3>
          {pendientes.slice(0, 4).map(p => <Partido key={`${p.jornadaId}-${p.id}`} p={p} hoyStr={hoyStr} onAbrir={abrir} conFecha />)}
          {pendientes.length > 4 && <a className="ver-mas" href="#/calendario">Ver todos en el calendario</a>}
        </section>
    ),
    viene: () => (
      <section className="panel">
        <h3>Lo que viene</h3>
        {futuros.length
          ? futuros.slice(0, 5).map(p => <Partido key={`${p.jornadaId}-${p.id}`} p={p} hoyStr={hoyStr} onAbrir={abrir} conFecha tabla={tabla} />)
          : <p className="cal-vacio">No quedan partidos programados.</p>}
      </section>
    ),
    resumen: () => ultima && (
      <section className="panel">
        <h3>Jornada {ultima}</h3>
        <p className="cal-vacio">Los marcadores y lo más importante, en texto o en imagen, para compartir.</p>
        <button className="btn btn-sm btn-secondary" onClick={() => setResumen(true)}>Ver resumen</button>
      </section>
    ),
    pronosticos: () => (
      <section className="panel">
        <h3>Mis pronósticos</h3>
        <p className="cal-vacio">{b.contados ? `${b.puntos} puntos, ${b.aciertos} aciertos de ${b.contados}. Racha actual: ${b.racha}.` : 'Escribe el marcador que esperas y junta puntos cuando aciertes.'}</p>
        <a className="ver-mas" href="#/pronosticos">Pronosticar la siguiente jornada</a>
        <a className="ver-mas" href="#/grupos">Competir con amigos</a>
      </section>
    ),
    primeros: () => (
      <section className="panel">
        <h3>Primeros ocho</h3>
        <ol className="lista-simple">{tabla.slice(0, 8).map((s, i) => <li key={s.team.id}><span>{i + 1}. {s.team.name}</span><strong>{s.pts}</strong></li>)}</ol>
      </section>
    ),
    goleo: () => {
      const g = estadisticas(currentTorneo).goleo.slice(0, 8)
      return (
        <section className="panel">
          <h3>Goleadores</h3>
          {g.length ? <ol className="lista-simple">{g.map(x => <li key={x.id}><span>{x.jugador}, {nombre(x.equipo)}</span><strong>{x.goles}</strong></li>)}</ol> : <p className="cal-vacio">Aparecerán cuando anotes goles en los partidos.</p>}
        </section>
      )
    },
  }

  return (
    <div id="tab-inicio">
      <div className="section-header">
        <h2 className="section-title">Hola, {authUser.name.split(' ')[0]}</h2>
        <div className="ajuste-botones">
          <a className="btn btn-sm btn-secondary" href="#/pantalla">Pantalla grande</a>
          <button className="btn btn-sm btn-secondary" aria-expanded={editando} onClick={() => setEditando(!editando)}>{editando ? 'Listo' : 'Personalizar'}</button>
        </div>
      </div>
      {editando && <Personalizar bloques={bloques} onCambiar={l => setAjuste('inicio', l)} />}
      <Estrenar />
      <div className="inicio-bloques">
        {bloques.filter(x => x.visible).map(x => { const c = dibujar[x.id](); return c && <div key={x.id} className={x.mitad ? 'mitad' : ''}>{c}</div> })}
      </div>
      {resumen && <ResumenModal onClose={() => setResumen(false)} />}

      {resultado && <ResultadoModal isOpen {...resultado} onClose={() => setResultado(null)}
        onSaved={(jornadaId, partidoId, update, seguir) => { guardarResultado(jornadaId, partidoId, update); if (seguir) setResultado({ jornadaId, partidoId }) }} />}
      {cc && <ConcacafModal key={concacafId} partido={cc} onClose={() => setConcacafId(null)} />}
    </div>
  )
}
