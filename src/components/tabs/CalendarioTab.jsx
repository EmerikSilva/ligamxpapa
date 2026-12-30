import { useMemo, useState } from 'react'
import LogoImg from '../ui/LogoImg'
import ResultadoModal from '../modals/ResultadoModal'
import ConcacafModal from '../modals/ConcacafModal'
import { LIGA_MX_TEAMS_ALPHA, getTeamById } from '../../data/teams'
import { CLAUSURA_2027_ID } from '../../data/clausura2027'
import { useApp } from '../../context/AppContext'
import { agruparPorDia, diaSemana, fmt, hoy, semanaDe, semanasDelMes, sumarDias, sumarMeses } from '../../utils/calendario'

const VISTAS = [['semana', 'Semana'], ['mes', 'Mes'], ['anio', 'Año']]
const FILTROS = [['todo', 'Todo'], ['liga', 'Liga MX'], ['concacaf', 'Concacaf'], ['seleccion', 'Selección']]
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const TIPO = { liguilla: 'Liguilla', concacaf: 'Concacaf', seleccion: 'Selección' }
const VACIO = { liga: [], concacaf: [], eventos: [], jornadas: [] }

const corto = x => getTeamById(x)?.short || x
const largo = x => getTeamById(x)?.name || x
const marcador = p => (p.jugado ? `${p.golesLocal}-${p.golesVisitante}` : p.hora)
const tituloEvento = e => (e.tipo === 'seleccion' ? e.nombre : `${TIPO[e.tipo]}: ${e.nombre}`)

export default function CalendarioTab({ isActive }) {
  const { currentTorneo, torneoData, setTorneoActual, updateCurrentTorneo } = useApp()
  const [vista, setVista] = useState('mes')
  const [filtro, setFiltro] = useState('todo')
  const [equipo, setEquipo] = useState('')
  const [fecha, setFecha] = useState(hoy)
  const [resultado, setResultado] = useState(null) // { jornadaId, partidoId }
  const [concacafId, setConcacafId] = useState(null)

  const dias = useMemo(() => agruparPorDia(currentTorneo, filtro, equipo), [currentTorneo, filtro, equipo])
  if (!isActive) return null

  const hoyStr = hoy()
  const partidos = Object.entries(dias).flatMap(([f, d]) => [...d.liga, ...d.concacaf].map(p => ({ ...p, fecha: f })))
  const jugados = partidos.filter(p => p.jugado).length
  const sinCapturar = partidos.filter(p => !p.jugado && p.fecha < hoyStr).map(p => p.fecha).sort()
  const proximo = partidos.filter(p => !p.jugado && p.fecha >= hoyStr)
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`))[0]

  const clausura = torneoData.torneos.find(t => t.id === CLAUSURA_2027_ID)
  const partidoConcacaf = currentTorneo?.concacaf?.find(p => p.id === concacafId)

  function mover(n) {
    if (vista === 'semana') setFecha(sumarDias(fecha, 7 * n))
    else setFecha(sumarMeses(fecha, vista === 'mes' ? n : 12 * n))
  }

  function guardarResultado(jornadaId, partidoId, update, abrirSiguiente) {
    if (update) {
      updateCurrentTorneo({
        ...currentTorneo,
        jornadas: currentTorneo.jornadas.map(j => String(j.id) !== String(jornadaId) ? j : {
          ...j, partidos: j.partidos.map(p => String(p.id) === String(partidoId) ? { ...p, ...update } : p),
        }),
      })
    }
    if (abrirSiguiente) setResultado({ jornadaId, partidoId })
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
            Próximo: {corto(proximo.localId || proximo.local)} vs {corto(proximo.visitanteId || proximo.visitante)}, {fmt(proximo.fecha, { weekday: 'short', day: 'numeric', month: 'short' })} {proximo.hora}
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
        <div className="cal-anio">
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
        <div className={`cal-grid ${vista}`}>
          {DIAS.map(d => <span key={d} className="cal-dow">{d}</span>)}
          {(vista === 'mes' ? semanasDelMes(fecha).flat() : semana).map(f => (
            <Dia key={f} f={f} d={dias[f] || VACIO} hoyStr={hoyStr} activo={f === fecha}
              fuera={vista === 'mes' && f.slice(0, 7) !== fecha.slice(0, 7)}
              max={vista === 'mes' ? 3 : 99} onClick={() => setFecha(f)} />
          ))}
        </div>
      )}

      <div className="cal-leyenda">
        <span className="liga">Liga MX</span><span className="liguilla">Liguilla</span>
        <span className="concacaf">Concacaf</span><span className="seleccion">Selección / FIFA</span>
      </div>

      <DetalleDia f={fecha} d={dias[fecha] || VACIO} hoyStr={hoyStr} onAbrir={abrir} />

      {filtro === 'concacaf' && <ListaConcacaf dias={dias} hoyStr={hoyStr} onAbrir={abrir} />}

      {resultado && (
        <ResultadoModal isOpen jornadaId={resultado.jornadaId} partidoId={resultado.partidoId}
          onClose={() => setResultado(null)} onSaved={guardarResultado} />
      )}
      {partidoConcacaf && <ConcacafModal key={concacafId} partido={partidoConcacaf} onClose={() => setConcacafId(null)} />}
    </div>
  )
}

function Segmento({ opciones, valor, onChange, etiqueta }) {
  return (
    <div className="cal-segmento" role="group" aria-label={etiqueta}>
      {opciones.map(([id, texto]) => (
        <button key={id} className={valor === id ? 'activo' : ''} aria-pressed={valor === id} onClick={() => onChange(id)}>{texto}</button>
      ))}
    </div>
  )
}

function claseDia(f, hoyStr, activo) {
  return `${f < hoyStr ? ' pasado' : ''}${f === hoyStr ? ' hoy' : ''}${activo ? ' activo' : ''}`
}

function Dia({ f, d, hoyStr, activo, fuera, max, onClick }) {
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
          <span key={`${deLiga}${p.id}`} className={`cal-item ${deLiga ? 'liga' : 'concacaf'}${!p.jugado && f < hoyStr ? ' pendiente' : ''}`}>
            {corto(p.localId || p.local)} <b>{marcador(p)}</b> {corto(p.visitanteId || p.visitante)}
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

function DetalleDia({ f, d, hoyStr, onAbrir }) {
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
          {d.liga.filter(p => p.numero === n).map(p => <Partido key={p.id} p={p} f={f} hoyStr={hoyStr} onAbrir={onAbrir} />)}
        </div>
      ))}
      {d.concacaf.length > 0 && <h4>Concacaf Champions Cup</h4>}
      {d.concacaf.map(p => <Partido key={p.id} p={p} f={f} hoyStr={hoyStr} onAbrir={onAbrir} />)}
      {vacio && <p className="cal-vacio">No hay partidos ni eventos este día.</p>}
    </section>
  )
}
const DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']

function Partido({ p, f, hoyStr, onAbrir, conFecha }) {
  const local = p.localId || p.local
  const visitante = p.visitanteId || p.visitante
  const estado = p.jugado ? 'Jugado' : f < hoyStr ? 'Falta resultado' : f === hoyStr ? 'Hoy' : 'Pendiente'
  const datos = [
    conFecha && fmt(f, { weekday: 'short', day: 'numeric', month: 'short' }),
    p.hora && `${p.hora} centro${p.horaLocal ? ` / ${p.horaLocal} local` : ''}`,
    p.leg && `${p.ronda}, ${p.leg.toLowerCase()}`,
    p.estadio,
  ].filter(Boolean)
  return (
    <button className="cal-partido" onClick={() => onAbrir(p)}>
      <span className="cal-eq"><LogoImg team={getTeamById(local)} /> {largo(local)}</span>
      <span className="cal-marcador">{p.jugado ? `${p.golesLocal} : ${p.golesVisitante}` : 'vs'}</span>
      <span className="cal-eq der">{largo(visitante)} <LogoImg team={getTeamById(visitante)} /></span>
      <span className="cal-datos">
        <span>{datos.join(' · ')}</span>
        <span className={p.jugado ? 'ok' : f < hoyStr ? 'pendiente' : ''}>{estado}</span>
      </span>
    </button>
  )
}

/** Calendario aparte de Concacaf: todos los partidos y las rondas por definirse. */
function ListaConcacaf({ dias, hoyStr, onAbrir }) {
  const fechas = Object.keys(dias).sort()
  const partidos = fechas.flatMap(f => dias[f].concacaf)
  const eventos = [...new Map(fechas.flatMap(f => dias[f].eventos).map(e => [e.id, e])).values()]
    .filter(e => !partidos.some(p => p.fecha >= e.desde && p.fecha <= e.hasta) && !/^(Primera|Octavos)/.test(e.nombre))
  if (!partidos.length && !eventos.length) return null
  return (
    <section className="cal-detalle" id="lista-concacaf">
      <h3>Concacaf Champions Cup 2027</h3>
      {!partidos.length && <p className="cal-vacio">Este equipo no participa.</p>}
      {[...new Set(partidos.map(p => p.ronda))].map(r => (
        <div key={r}>
          <h4>{r}</h4>
          {partidos.filter(p => p.ronda === r).map(p => <Partido key={p.id} p={p} f={p.fecha} hoyStr={hoyStr} onAbrir={onAbrir} conFecha />)}
        </div>
      ))}
      {partidos.length > 0 && <>
        <h4>Por definirse</h4>
        {eventos.map(e => (
          <p key={e.id} className="cal-evento concacaf">{e.nombre}
            <small>{fmt(e.desde, { day: 'numeric', month: 'short' })} al {fmt(e.hasta, { day: 'numeric', month: 'short' })}</small>
          </p>
        ))}
      </>}
    </section>
  )
}
