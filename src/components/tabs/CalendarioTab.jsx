import { useEffect, useMemo, useState } from 'react'
import Partido from '../calendario/Partido'
import Segmento from '../ui/Segmento'
import ResultadoModal from '../modals/ResultadoModal'
import ConcacafModal from '../modals/ConcacafModal'
import { LIGA_MX_TEAMS_ALPHA, getTeamById } from '../../data/teams'
import { esClausura2027 } from '../../data/clausura2027'
import { useApp } from '../../context/AppContext'
import { useDeslizar } from '../../hooks/useDeslizar'
import { calculateStandings } from '../../utils/standings'
import { fmtHora, zonaHoraria } from '../../utils/datetime'
import { agruparPorDia, diaSemana, fmt, hoy, semanaDe, semanasDelMes, sumarDias, sumarMeses } from '../../utils/calendario'

const VISTAS = [['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']]
const FILTROS = [['todo', 'Todo'], ['liga', 'Liga MX'], ['concacaf', 'Concacaf'], ['seleccion', 'Selección']]
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const TIPO = { liguilla: 'Liguilla', concacaf: 'Concacaf', seleccion: 'Selección' }
const VACIO = { liga: [], concacaf: [], eventos: [], jornadas: [] }

const corto = x => getTeamById(x)?.short || x
const marcador = p => (p.jugado ? `${p.golesLocal}-${p.golesVisitante}` : fmtHora(p.hora))
const tituloEvento = e => (e.tipo === 'seleccion' ? e.nombre : `${TIPO[e.tipo]}: ${e.nombre}`)

export default function CalendarioTab({ isActive, param }) {
  const { currentTorneo, torneoData, setTorneoActual, guardarResultado, ajustes } = useApp()
  const [vista, setVista] = useState(ajustes.vista)
  const [filtro, setFiltro] = useState('todo')
  const [equipo, setEquipo] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [resultado, setResultado] = useState(null) // { jornadaId, partidoId }
  const [concacafId, setConcacafId] = useState(null)

  // #/calendario/2027-01-08 abre ese día
  useEffect(() => { if (isActive && /^\d{4}-\d\d-\d\d$/.test(param || '')) setFecha(param) }, [isActive, param])
  const deslizar = useDeslizar(n => mover(n))
  const tabla = useMemo(() => calculateStandings(currentTorneo?.jornadas || []), [currentTorneo])
  const dias = useMemo(() => agruparPorDia(currentTorneo, filtro, equipo), [currentTorneo, filtro, equipo])
  if (!isActive) return null

  const hoyStr = hoy()
  const partidos = Object.values(dias).flatMap(d => [...d.liga, ...d.concacaf])
  const jugados = partidos.filter(p => p.jugado).length
  const sinCapturar = partidos.filter(p => !p.jugado && p.fecha < hoyStr).map(p => p.fecha).sort()
  const proximo = partidos.filter(p => !p.jugado && p.fecha >= hoyStr)
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))[0]

  const clausura = torneoData.torneos.find(esClausura2027)
  const partidoConcacaf = currentTorneo?.concacaf?.find(p => p.id === concacafId)

  function mover(n) {
    if (vista === 'semana') setFecha(sumarDias(fecha, 7 * n))
    else setFecha(sumarMeses(fecha, vista === 'mes' ? n : 12 * n))
  }

  const abrir = p => (p.jornadaId != null ? setResultado({ jornadaId: p.jornadaId, partidoId: p.id }) : setConcacafId(p.id))

  const semana = semanaDe(fecha)
  const titulo = vista === 'anio' ? fecha.slice(0, 4)
    : vista === 'mes' ? fmt(fecha, { month: 'long', year: 'numeric' })
    : `${fmt(semana[0], { day: 'numeric', month: 'short' })} – ${fmt(semana[6], { day: 'numeric', month: 'short', year: 'numeric' })}`

  return (
    <div className="tab-panel active" id="tab-calendario">
      <div className="section-header">
        <h2 className="section-title">Calendario</h2>
        <Segmento opciones={VISTAS} valor={vista} onChange={setVista} etiqueta="Vista" />
      </div>

      {clausura && currentTorneo?.id !== clausura.id && (
        <div className="cal-aviso">
          <span>Estás viendo {currentTorneo?.nombre}. El calendario oficial está en {clausura.nombre}.</span>
          <button className="btn btn-sm btn-primary" onClick={() => setTorneoActual(clausura.id)}>Usar {clausura.nombre}</button>
        </div>
      )}

      <div className="cal-resumen">
        <span><strong>{jugados}</strong> de {partidos.length} partidos jugados</span>
        {sinCapturar.length > 0 && (
          <button className="cal-link pendiente" onClick={() => setFecha(sinCapturar[0])}>
            {sinCapturar.length} sin resultado
          </button>
        )}
        {proximo && (
          <button className="cal-link" onClick={() => setFecha(proximo.fecha)}>
            Próximo: {corto(proximo.localId || proximo.local)} vs {corto(proximo.visitanteId || proximo.visitante)}, {fmt(proximo.fecha, { weekday: 'short', day: 'numeric', month: 'short' })} {fmtHora(proximo.hora)}
          </button>
        )}
      </div>

      <div className="cal-filtros">
        <Segmento opciones={FILTROS} valor={filtro} onChange={setFiltro} etiqueta="Competencia" />
        <select className="form-input form-input-sm cal-equipo" aria-label="Filtrar por equipo"
          value={equipo} onChange={e => setEquipo(e.target.value)}>
          <option value="">Todos los equipos</option>
          {LIGA_MX_TEAMS_ALPHA.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      <div className="cal-nav">
        <button className="btn btn-sm btn-secondary" aria-label="Anterior" onClick={() => mover(-1)}>‹</button>
        <h3 aria-live="polite">{titulo}</h3>
        <button className="btn btn-sm btn-secondary" aria-label="Siguiente" onClick={() => mover(1)}>›</button>
        <button className="btn btn-sm btn-ghost" onClick={() => setFecha(hoyStr)}>Hoy</button>
      </div>

      {vista === 'anio' ? (
        <div className="cal-anio" {...deslizar}>
          {Array.from({ length: 12 }, (_, i) => `${fecha.slice(0, 4)}-${String(i + 1).padStart(2, '0')}-01`).map(mes => (
            <div key={mes} className="cal-mini">
              <button className="cal-mini-titulo" onClick={() => { setFecha(mes); setVista('mes') }}>{fmt(mes, { month: 'long' })}</button>
              <div className="cal-mini-grid">
                {DIAS.map(d => <span key={d} className="cal-mini-dow">{d[0]}</span>)}
                {semanasDelMes(mes).flat().map(f => f.slice(0, 7) !== mes.slice(0, 7)
                  ? <span key={f} />
                  : <DiaMini key={f} f={f} d={dias[f]} hoyStr={hoyStr} activo={f === fecha} onClick={() => setFecha(f)} />)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`cal-grid ${vista}`} {...deslizar}>
          {DIAS.map(d => <span key={d} className="cal-dow">{d}</span>)}
          {(vista === 'mes' ? semanasDelMes(fecha).flat() : semana).map(f => (
            <Dia key={f} f={f} d={dias[f] || VACIO} hoyStr={hoyStr} activo={f === fecha}
              fuera={vista === 'mes' && f.slice(0, 7) !== fecha.slice(0, 7)}
              max={vista === 'mes' ? 3 : 99} conSede={vista === 'semana' && ajustes.horaEstadio} mio={ajustes.equipo} onClick={() => setFecha(f)} />
          ))}
        </div>
      )}

      <div className="cal-leyenda">
        <span className="liga">Liga MX</span><span className="liguilla">Liguilla</span>
        <span className="concacaf">Concacaf</span><span className="seleccion">Selección / FIFA</span>
        <small>Horarios en tu zona: {zonaHoraria()}</small>
      </div>

      <DetalleDia f={fecha} d={dias[fecha] || VACIO} hoyStr={hoyStr} onAbrir={abrir} tabla={tabla} />

      {resultado && (
        <ResultadoModal isOpen jornadaId={resultado.jornadaId} partidoId={resultado.partidoId}
          onClose={() => setResultado(null)} onSaved={(jornadaId, partidoId, update, seguir) => { guardarResultado(jornadaId, partidoId, update); if (seguir) setResultado({ jornadaId, partidoId }) }} />
      )}
      {partidoConcacaf && <ConcacafModal key={concacafId} partido={partidoConcacaf} onClose={() => setConcacafId(null)} />}
    </div>
  )
}

function claseDia(f, hoyStr, activo) {
  return `${f < hoyStr ? ' pasado' : ''}${f === hoyStr ? ' hoy' : ''}${activo ? ' activo' : ''}`
}

function Dia({ f, d, hoyStr, activo, fuera, max, conSede, mio, onClick }) {
  const partidos = [...d.liga, ...d.concacaf]
  // Con partidos de Concacaf ese día, la franja de la ronda sobra
  const eventos = d.eventos.filter(e => e.tipo !== 'concacaf' || !d.concacaf.length)
  return (
    <button className={`cal-dia${claseDia(f, hoyStr, activo)}${fuera ? ' fuera' : ''}`} aria-pressed={activo}
      aria-label={`${fmt(f, { weekday: 'long', day: 'numeric', month: 'long' })}, ${partidos.length} partidos`} onClick={onClick}>
      <span className="cal-dia-top">
        <span className="cal-num">{Number(f.slice(8))}</span>
        {d.jornadas.map(n => <span key={n} className="cal-j">J{n}</span>)}
      </span>
      {eventos.map(e => <span key={e.id} className={`cal-item ${e.tipo}`}>{tituloEvento(e)}</span>)}
      {partidos.slice(0, max).map(p => {
        const deLiga = p.jornadaId != null
        return (
          <span key={`${deLiga}${p.id}`} className={`cal-item ${deLiga ? 'liga' : 'concacaf'}${!p.jugado && f < hoyStr ? ' pendiente' : ''}${mio && [p.localId, p.visitanteId, p.local, p.visitante].includes(mio) ? ' mio' : ''}`}>
            {corto(p.localId || p.local)} <b>{marcador(p)}</b> {corto(p.visitanteId || p.visitante)}
            {conSede && !p.jugado && p.horaSede && p.horaSede !== p.hora && <small>{fmtHora(p.horaSede)} en el estadio</small>}
          </span>
        )
      })}
      {partidos.length > max && <span className="cal-mas">+{partidos.length - max} más</span>}
      <span className="cal-puntos">
        {d.liga.length > 0 && <i className="liga" />}
        {d.concacaf.length > 0 && <i className="concacaf" />}
        {eventos.map(e => <i key={e.id} className={e.tipo} />)}
      </span>
    </button>
  )
}

function DiaMini({ f, d, hoyStr, activo, onClick }) {
  const tipo = !d ? '' : d.liga.length ? 'liga' : d.concacaf.length ? 'concacaf' : d.eventos[0]?.tipo || ''
  const detalle = d ? [...d.jornadas.map(n => `Jornada ${n}`), ...d.eventos.map(tituloEvento)].join(', ') : ''
  return (
    <button className={`cal-mini-dia ${tipo}${claseDia(f, hoyStr, activo)}`} title={detalle}
      aria-label={`${fmt(f, { day: 'numeric', month: 'long' })}${detalle ? `: ${detalle}` : ''}`} onClick={onClick}>
      {Number(f.slice(8))}
    </button>
  )
}

function DetalleDia({ f, d, hoyStr, onAbrir, tabla }) {
  const estado = f === hoyStr ? 'Hoy' : f < hoyStr ? 'Día pasado' : ''
  const vacio = !d.liga.length && !d.concacaf.length && !d.eventos.length
  return (
    <section className="cal-detalle">
      <h3>{fmt(f, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}{estado && <em>{estado}</em>}</h3>
      {d.eventos.map(e => (
        <p key={e.id} className={`cal-evento ${e.tipo}`}>
          {tituloEvento(e)}
          {e.desde !== e.hasta && <small>{fmt(e.desde, { day: 'numeric', month: 'short' })} al {fmt(e.hasta, { day: 'numeric', month: 'short' })}</small>}
        </p>
      ))}
      {d.jornadas.map(n => (
        <div key={n}>
          <h4>Jornada {n}, {DIAS_LARGOS[diaSemana(f)]}</h4>
          {d.liga.filter(p => p.numero === n).map(p => <Partido key={p.id} p={p} hoyStr={hoyStr} onAbrir={onAbrir} tabla={tabla} />)}
        </div>
      ))}
      {d.concacaf.length > 0 && <h4>Concacaf Champions Cup</h4>}
      {d.concacaf.map(p => <Partido key={p.id} p={p} hoyStr={hoyStr} onAbrir={onAbrir} />)}
      {vacio && <p className="cal-vacio">No hay partidos ni eventos este día.</p>}
    </section>
  )
}
const DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
