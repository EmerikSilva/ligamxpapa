import { useMemo, useState } from 'react'
import { getTeamById, LIGA_MX_TEAMS_ALPHA } from '../../data/teams'
import { caraACara } from '../../utils/caraacara'
import { fmtDate } from '../../utils/datetime'
import { useApp } from '../../context/AppContext'

const nombre = id => getTeamById(id)?.name

/** Historial entre el equipo de la ficha y un rival. Empieza con su próximo rival. */
export default function CaraACara({ equipo, sugerido }) {
  const { torneoData } = useApp()
  const [elegido, setElegido] = useState('')
  const rival = [elegido, sugerido].find(id => id && id !== equipo) || LIGA_MX_TEAMS_ALPHA.find(t => t.id !== equipo).id
  const h = useMemo(() => caraACara(torneoData.torneos, equipo, rival), [torneoData.torneos, equipo, rival])
  const prox = h.proximos[0]
  return (
    <section className="panel cara">
      <div className="panel-titulo">
        <h3>Cara a cara</h3>
        <select className="form-input form-input-sm" aria-label="Rival" value={rival} onChange={e => setElegido(e.target.value)}>
          {LIGA_MX_TEAMS_ALPHA.filter(t => t.id !== equipo).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      {h.jugados.length ? <>
        <dl className="numeros">
          <div><dt>Ganó {nombre(equipo)}</dt><dd>{h.ganaA}</dd></div><div><dt>Empates</dt><dd>{h.empates}</dd></div><div><dt>Ganó {nombre(rival)}</dt><dd>{h.ganaB}</dd></div>
        </dl>
        <span className="cara-barra" aria-hidden="true"><i style={{ flexGrow: h.ganaA }} /><i style={{ flexGrow: h.empates }} /><i style={{ flexGrow: h.ganaB }} /></span>
        <p className="cal-vacio">Goles: {nombre(equipo)} {h.golesA}, {nombre(rival)} {h.golesB}.</p>
        <ul className="lista-simple">{h.jugados.map(p => (
          <li key={p.clave}><span>{nombre(p.localId)} vs {nombre(p.visitanteId)}<small>{p.torneo}, {p.detalle}{p.fecha ? `, ${fmtDate(p.fecha, '')}` : ''}</small></span><strong>{p.golesLocal}-{p.golesVisitante}</strong></li>
        ))}</ul>
      </> : <p className="cal-vacio">No hay partidos jugados entre ellos en tus torneos.</p>}
      {prox && <p className="necesita">Próximo: {nombre(prox.localId)} vs {nombre(prox.visitanteId)}, {fmtDate(prox.fecha, prox.hora)}.</p>}
    </section>
  )
}
