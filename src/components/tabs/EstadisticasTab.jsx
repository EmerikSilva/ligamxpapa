import { useMemo, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import Segmento from '../ui/Segmento'
import { getTeamById } from '../../data/teams'
import { AMARILLAS_SUSPENSION, estadisticas } from '../../utils/estadisticas'
import { useApp } from '../../context/AppContext'

const VISTAS = [
  ['goleo', 'Goleo', [['Goles', 'goles'], ['De penal', 'penales']]],
  ['asistencias', 'Asistencias', [['Asistencias', 'asistencias']]],
  ['tarjetas', 'Tarjetas', [['Amarillas', 'amarillas'], ['Rojas', 'rojas']]],
  ['suspendidos', 'Suspendidos', [['Motivo', 'motivo']]],
]

export default function EstadisticasTab({ isActive }) {
  const { currentTorneo } = useApp()
  const [vista, setVista] = useState('goleo')
  const e = useMemo(() => estadisticas(currentTorneo), [currentTorneo])
  if (!isActive) return null
  const [, , columnas] = VISTAS.find(v => v[0] === vista)
  return (
    <div id="tab-estadisticas">
      <div className="section-header"><h2 className="section-title">Estadísticas</h2><Segmento opciones={VISTAS} valor={vista} onChange={setVista} etiqueta="Tabla" /></div>
      <p className="modulo-intro">
        {vista === 'suspendidos' ? `Se pierden el próximo partido por tarjeta roja o por juntar ${AMARILLAS_SUSPENSION} amarillas, según lo que hayas capturado. No incluye castigos adicionales de la liga.`
          : 'Se arman con los goles y tarjetas que anotas al capturar cada resultado.'}
      </p>
      {e[vista].length ? (
        <div className="card table-scroll">
          <table className="standings-table">
            <thead><tr><th className="col-pos">#</th><th className="col-team">Jugador</th>{columnas.map(([t]) => <th key={t}>{t}</th>)}</tr></thead>
            <tbody>
              {e[vista].map((x, i) => (
                <tr key={x.id}>
                  <td className="col-pos"><span className="pos-num">{i + 1}</span></td>
                  <td className="col-team"><div className="team-cell"><LogoImg team={getTeamById(x.equipo)} size="table" /><span className="team-name">{x.jugador}</span></div></td>
                  {columnas.map(([t, c]) => <td key={t}>{x[c]}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="cal-vacio">{vista === 'suspendidos' ? 'No hay suspendidos para la próxima jornada.' : 'Todavía no hay datos. Abre un partido y agrega goles o tarjetas.'}</p>}
    </div>
  )
}
