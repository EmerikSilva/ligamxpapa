import LogoImg from '../ui/LogoImg'
import { getTeamById } from '../../data/teams'
import { fmt } from '../../utils/calendario'

const largo = x => getTeamById(x)?.name || x

/** Fila de un partido de liga o de Concacaf, con fecha y hora ya en la zona del navegador. */
export default function Partido({ p, hoyStr, onAbrir, conFecha }) {
  const local = p.localId || p.local
  const visitante = p.visitanteId || p.visitante
  const pasado = p.fecha < hoyStr
  const estado = p.jugado ? 'Jugado' : pasado ? 'Falta resultado' : p.fecha === hoyStr ? 'Hoy' : 'Pendiente'
  const datos = [
    conFecha && fmt(p.fecha, { weekday: 'short', day: 'numeric', month: 'short' }),
    p.hora && `${p.hora} tu hora`,
    p.horaSede && `${p.horaSede} hora local del estadio`,
    p.leg && (conFecha ? p.leg : `${p.ronda}, ${p.leg.toLowerCase()}`),
    p.estadio,
  ].filter(Boolean)
  return (
    <button className="cal-partido" onClick={() => onAbrir(p)}>
      <span className="cal-eq"><LogoImg team={getTeamById(local)} /> {largo(local)}</span>
      <span className="cal-marcador">{p.jugado ? `${p.golesLocal} : ${p.golesVisitante}` : 'vs'}</span>
      <span className="cal-eq der">{largo(visitante)} <LogoImg team={getTeamById(visitante)} /></span>
      <span className="cal-datos">
        <span>{datos.join(' · ')}</span>
        <span className={p.jugado ? 'ok' : pasado ? 'pendiente' : ''}>{estado}</span>
      </span>
    </button>
  )
}
