import { useEffect, useMemo, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import { getTeamById } from '../../data/teams'
import { calculateStandings } from '../../utils/standings'
import { agruparPorDia, fmt, hoy } from '../../utils/calendario'
import { fmtHora } from '../../utils/datetime'
import { estadisticas } from '../../utils/estadisticas'
import { useApp } from '../../context/AppContext'

const SEGUNDOS = 15
const nombre = x => getTeamById(x)?.name || x

/** Vista para la televisión: rota sola entre los partidos, la tabla y el goleo. */
export default function PantallaTab({ isActive }) {
  const { currentTorneo } = useApp()
  const [n, setN] = useState(0)
  const [ahora, setAhora] = useState(() => new Date())
  const salir = () => { if (document.fullscreenElement) document.exitFullscreen(); window.location.hash = '/inicio' }

  useEffect(() => {
    if (!isActive) return
    const giro = setInterval(() => setN(x => x + 1), SEGUNDOS * 1000)
    const reloj = setInterval(() => setAhora(new Date()), 10000)
    const tecla = e => { if (e.key === 'Escape') salir(); if (e.key === 'ArrowRight') setN(x => x + 1) }
    window.addEventListener('keydown', tecla)
    document.body.style.overflow = 'hidden'
    let bloqueo, vivo = true
    const despierta = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then(b => { if (vivo) bloqueo = b; else b.release() }).catch(() => {}) }
    despierta()
    document.addEventListener('visibilitychange', despierta)
    return () => {
      vivo = false
      clearInterval(giro); clearInterval(reloj); window.removeEventListener('keydown', tecla); document.removeEventListener('visibilitychange', despierta)
      document.body.style.overflow = ''; bloqueo?.release()
    }
  }, [isActive])

  const dia = hoy()
  const vistas = useMemo(() => {
    if (!isActive || !currentTorneo) return []
    const dias = agruparPorDia(currentTorneo, 'todo', '')
    const con = Object.keys(dias).filter(f => dias[f].liga.length + dias[f].concacaf.length).sort()
    const f = con.find(x => x >= dia) || con.at(-1)
    const tabla = calculateStandings(currentTorneo.jornadas)
    const goleo = estadisticas(currentTorneo).goleo.slice(0, 8)
    return [
      f && { titulo: f === dia ? 'Partidos de hoy' : fmt(f, { weekday: 'long', day: 'numeric', month: 'long' }), partidos: [...dias[f].liga, ...dias[f].concacaf] },
      { titulo: 'Tabla de posiciones', tabla },
      goleo.length > 0 && { titulo: 'Goleo', goleo },
    ].filter(Boolean)
  }, [isActive, currentTorneo, dia])
  if (!isActive) return null
  const v = vistas[n % (vistas.length || 1)]

  return (
    <div id="tab-pantalla" className="pantalla" role="dialog" aria-label="Pantalla grande">
      <header><h2>{v?.titulo || 'Sin torneo'}</h2><span>{currentTorneo?.nombre}</span>
        <time>{fmtHora(`${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`)}</time></header>
      <div className="pantalla-cuerpo" key={n}>
        {v?.partidos && <ul className="pantalla-partidos">{v.partidos.map(p => {
          const [l, w] = [p.localId || p.local, p.visitanteId || p.visitante]
          return <li key={`${p.jornadaId}-${p.id}`}><span>{nombre(l)}<LogoImg team={getTeamById(l)} size="lg" /></span><strong>{p.jugado ? `${p.golesLocal} - ${p.golesVisitante}` : fmtHora(p.hora) || 'vs'}</strong><span><LogoImg team={getTeamById(w)} size="lg" />{nombre(w)}</span></li>
        })}</ul>}
        {v?.tabla && <ol className="pantalla-tabla">{v.tabla.map((s, i) => <li key={s.team.id} className={i < 8 ? 'dentro' : ''}><b>{i + 1}</b><LogoImg team={s.team} size="md" /><span>{s.team.name}</span><small>{s.pj} PJ</small><strong>{s.pts}</strong></li>)}</ol>}
        {v?.goleo && <ol className="pantalla-tabla una">{v.goleo.map((g, i) => <li key={g.id}><b>{i + 1}</b><LogoImg team={getTeamById(g.equipo)} size="md" /><span>{g.jugador}</span><strong>{g.goles}</strong></li>)}</ol>}
      </div>
      <footer>
        <button className="btn btn-sm btn-secondary" onClick={() => setN(n + 1)}>Siguiente</button>
        {document.fullscreenEnabled && <button className="btn btn-sm btn-secondary" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())}>Pantalla completa</button>}
        <button className="btn btn-sm btn-secondary" onClick={salir}>Salir</button>
      </footer>
    </div>
  )
}
