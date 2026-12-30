import { useEffect, useState } from 'react'
import TarjetaModal from '../modals/TarjetaModal'
import LogoImg from '../ui/LogoImg'
import { getTeamById } from '../../data/teams'
import { balance, comenzo, logros, puntosDe } from '../../utils/pronosticos'
import { fmtDate } from '../../utils/datetime'
import { claveDe } from '../../utils/quiniela'
import { useQuiniela } from '../../hooks/useQuiniela'
import { useApp } from '../../context/AppContext'

const nombre = id => getTeamById(id)?.name
const ENVIO = {
  enviando: 'Enviando a tus grupos…',
  enviado: 'Tus grupos ya tienen estos pronósticos.',
  cerrado: 'Un partido ya había empezado: ese cambio no cuenta en tus grupos.',
  error: 'Todavía no llegan a tus grupos. Revisa tu internet y vuelve a abrir esta sección antes de que empiece el partido.',
}

export default function PronosticosTab({ isActive, param }) {
  const { currentTorneo, cambiarTorneo } = useApp()
  const [numero, setNumero] = useState(null)
  const [borrador, setBorrador] = useState({}) // marcadores a medio escribir
  const [tarjeta, setTarjeta] = useState(false)
  const quiniela = useQuiniela(currentTorneo, isActive)
  useEffect(() => { if (isActive && Number(param)) setNumero(Number(param)) }, [isActive, param]) // #/pronosticos/9
  if (!isActive) return null
  const jornadas = [...(currentTorneo?.jornadas || [])].sort((a, b) => a.numero - b.numero)
  if (!jornadas.length) return <div id="tab-pronosticos" className="modulo-estado"><p>Este torneo todavía no tiene jornadas.</p></div>

  const abierto = p => !p.jugado && !comenzo(p)
  const jornada = jornadas.find(j => j.numero === numero) || jornadas.find(j => j.partidos.some(abierto)) || jornadas.at(-1)
  const pr = currentTorneo.pronosticos || {}
  const b = balance(currentTorneo)

  function poner(p, lado, texto) {
    const llave = `${currentTorneo.id}-${p.id}`
    const antes = borrador[llave] || { l: pr[p.id]?.l ?? '', v: pr[p.id]?.v ?? '' }
    const x = { ...antes, [lado]: texto === '' ? '' : Math.min(99, Math.max(0, Math.trunc(Number(texto)))) }
    setBorrador(s => ({ ...s, [llave]: x }))
    const t = Date.now(), vacio = x.l === '' || x.v === ''
    if (!vacio || pr[p.id]) quiniela.cambiar(claveDe(jornada.numero, p), vacio ? { t } : { ...x, t })
    cambiarTorneo(currentTorneo.id, torneo => {
      const { [p.id]: _, ...resto } = torneo.pronosticos || {}
      return { ...torneo, pronosticos: vacio ? resto : { ...resto, [p.id]: { ...x, t } } }
    })
  }

  return (
    <div id="tab-pronosticos">
      <div className="section-header">
        <h2 className="section-title">Pronósticos</h2>
        <select className="form-input form-input-sm cal-equipo" aria-label="Jornada" value={jornada.numero} onChange={e => setNumero(Number(e.target.value))}>
          {jornadas.map(j => <option key={j.id} value={j.numero}>Jornada {j.numero}</option>)}
        </select>
      </div>
      <p className="modulo-intro">Escribe el marcador que esperas. Se cierra cuando empieza el partido. El marcador exacto vale 3 puntos y atinar quién gana o que empatan vale 1.</p>

      <section className="panel">
        <dl className="numeros cuatro">
          <div><dt>Puntos</dt><dd>{b.puntos}</dd></div>
          <div><dt>Aciertos</dt><dd>{b.aciertos} de {b.contados}</dd></div>
          <div><dt>Exactos</dt><dd>{b.exactos}</dd></div>
          <div><dt>Racha</dt><dd>{b.racha}</dd></div>
        </dl>
        <div className="grupo-acciones">
          {b.contados > 0 && <button className="btn btn-sm btn-secondary" onClick={() => setTarjeta(true)}>Compartir mis aciertos</button>}
          <a className="btn btn-sm btn-secondary" href="#/grupos">{quiniela.grupos.length ? 'Ver mis grupos' : 'Competir con amigos'}</a>
        </div>
        {quiniela.estado && <p className="cal-vacio" role="status">{ENVIO[quiniela.estado]}</p>}
      </section>

      <section className="panel">
        <h3>Jornada {jornada.numero}</h3>
        {jornada.partidos.map(p => {
          const x = borrador[`${currentTorneo.id}-${p.id}`] || pr[p.id]
          const n = puntosDe(p, pr[p.id])
          return (
            <div key={p.id} className="sim-partido">
              <span>{nombre(p.localId)} <LogoImg team={getTeamById(p.localId)} /></span>
              {abierto(p) ? ['l', 'v'].map(l => <input key={l} type="number" inputMode="numeric" min="0" max="99" className="form-input form-input-sm" aria-label={`Goles de ${nombre(l === 'l' ? p.localId : p.visitanteId)}`} value={x?.[l] ?? ''} onChange={e => poner(p, l, e.target.value)} />)
                : <strong className="pronostico-cerrado">{pr[p.id] ? `${pr[p.id].l}-${pr[p.id].v}` : 'Sin pronóstico'}</strong>}
              <span><LogoImg team={getTeamById(p.visitanteId)} /> {nombre(p.visitanteId)}</span>
              <small>{p.jugado ? `Terminó ${p.golesLocal}-${p.golesVisitante}${n === null ? '' : n === 3 ? ', exacto: 3 puntos' : n ? ', acierto: 1 punto' : ', sin puntos'}` : comenzo(p) ? 'Cerrado, falta el resultado' : fmtDate(p.fecha, p.hora)}</small>
            </div>
          )
        })}
      </section>

      <section className="panel">
        <h3>Logros</h3>
        <ul className="logros">{logros(b).map(l => (
          <li key={l.nombre} className={l.listo ? 'listo' : ''}><strong>{l.nombre}</strong><small>{l.detalle}</small>
            <span className="barra"><i style={{ width: `${l.va / l.meta * 100}%` }} /></span><small>{l.listo ? 'Conseguido' : `${l.va} de ${l.meta}`}</small></li>
        ))}</ul>
      </section>
      {tarjeta && <TarjetaModal inicial="aciertos" onClose={() => setTarjeta(false)} />}
    </div>
  )
}
