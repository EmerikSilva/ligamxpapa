import LogoImg from '../ui/LogoImg'
import Dificultad from '../ui/Dificultad'
import { getTeamById } from '../../data/teams'
import { fmt } from '../../utils/calendario'
import { fmtHora } from '../../utils/datetime'
import { useApp } from '../../context/AppContext'

const largo = x => getTeamById(x)?.name || x

/** Fila de un partido de liga o de Concacaf, con fecha y hora ya en la zona del navegador. */
export default function Partido({ p, hoyStr, onAbrir, conFecha, tabla, equipo }) {
  const { ajustes } = useApp()
  const local = p.localId || p.local
  const visitante = p.visitanteId || p.visitante
  const pasado = p.fecha < hoyStr
  const estado = p.jugado ? 'Jugado' : pasado ? 'Falta resultado' : p.fecha === hoyStr ? 'Hoy' : 'Pendiente'
  const datos = [
    conFecha && fmt(p.fecha, { weekday: 'short', day: 'numeric', month: 'short' }),
    p.hora && (ajustes.horaEstadio ? `${fmtHora(p.hora)} tu hora` : fmtHora(p.hora)),
    ajustes.horaEstadio && p.horaSede && `${fmtHora(p.horaSede)} hora local del estadio`,
    p.leg && (conFecha ? p.leg : `${p.ronda}, ${p.leg.toLowerCase()}`),
    p.estadio,
  ].filter(Boolean)
  return (
    <button className={`cal-partido${ajustes.equipo && [local, visitante].includes(ajustes.equipo) ? ' mio' : ''}`} onClick={() => onAbrir(p)}>
      <span className="cal-eq"><LogoImg team={getTeamById(local)} /> {largo(local)}</span>
      <span className="cal-marcador">{p.jugado ? `${p.golesLocal} : ${p.golesVisitante}` : 'vs'}</span>
      <span className="cal-eq der">{largo(visitante)} <LogoImg team={getTeamById(visitante)} /></span>
      <span className="cal-datos">
        <span>{datos.join(' · ')}</span>
        <span className="cal-estado">
          {!p.jugado && !pasado && <Dificultad tabla={tabla} p={p} equipo={equipo || ajustes.equipo} />}
          <span className={p.jugado ? 'ok' : pasado ? 'pendiente' : ''}>{estado}</span>
        </span>
      </span>
    </button>
  )
}
