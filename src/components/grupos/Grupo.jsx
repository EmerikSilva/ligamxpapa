import { useCallback, useEffect, useRef, useState } from 'react'
import Comentarios from './Comentarios'
import LogoImg from '../ui/LogoImg'
import TarjetaModal from '../modals/TarjetaModal'
import { getTeamById } from '../../data/teams'
import { pedirGrupos } from '../../api/client'
import { enviarPronosticos, idComun } from '../../hooks/useQuiniela'
import { compartir } from '../../utils/compartir'
import { fmtDate } from '../../utils/datetime'
import { useApp } from '../../context/AppContext'

const nombre = id => getTeamById(id)?.name
const CADA = 45e3
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`
const volver = () => { window.location.hash = '/grupos' }

export default function Grupo({ id, inicial }) {
  const { authUser, torneoData, setTorneoActual, currentTorneo, addToast, confirm } = useApp()
  const [g, setG] = useState(null)
  const [error, setError] = useState('')
  const [jornada, setJornada] = useState(inicial)
  const [abiertos, setAbiertos] = useState(new Set())
  const [tarjeta, setTarjeta] = useState(false)
  const pedido = useRef(0) // descarta respuestas que llegan tarde
  const primera = useRef(true)
  const mios = useRef(torneoData.torneos)
  mios.current = torneoData.torneos

  const cargar = useCallback(async (n) => {
    const turno = ++pedido.current
    const r = await pedirGrupos('ver', { id, jornada: n })
    if (turno !== pedido.current) return
    if (r.error) setError(r.error)
    else { setG(r); setError('') }
    return r
  }, [id])

  useEffect(() => {
    let vivo = true
    cargar(jornada).then(async r => {
      // Los pronósticos escritos antes de entrar al grupo también cuentan
      const mio = vivo && primera.current && r?.torneo && mios.current.find(t => idComun(t) === r.torneo)
      if (mio && Object.keys(mio.pronosticos || {}).length && !(await enviarPronosticos(mio)).error && vivo) cargar(jornada)
      if (vivo) primera.current = false
    })
    const actualizar = () => { if (document.visibilityState === 'visible') cargar(jornada) }
    const reloj = setInterval(actualizar, CADA)
    document.addEventListener('visibilitychange', actualizar)
    return () => { vivo = false; clearInterval(reloj); document.removeEventListener('visibilitychange', actualizar) }
  }, [cargar, jornada])

  if (!g) return <div className="modulo-estado"><p>{error || 'Abriendo el grupo…'}</p>{error && <button className="btn btn-sm btn-secondary" onClick={volver}>Volver a mis grupos</button>}</div>

  const esCreador = g.creador === authUser.id
  const personas = new Map(g.tabla.map(f => [f.uid, f.nombre]))
  const enlace = `${window.location.origin}/#/grupos/${g.id}.${g.codigo}`
  const mio = torneoData.torneos.find(t => idComun(t) === g.torneo)

  async function hacer(accion, datos) {
    const r = await pedirGrupos(accion, { id, jornada: g.jornada, ...datos })
    if (r.error) { addToast(r.error, 'error'); return false }
    pedido.current++ // una actualización que ya venía en camino traería la lista anterior
    if (r.comentarios) setG(x => ({ ...x, comentarios: r.comentarios }))
    return true
  }
  async function administrar(accion, datos, [msg, titulo, ok], listo) {
    if (!await confirm(msg, titulo, ok) || !await hacer(accion, datos)) return
    addToast(listo)
    if (['salir', 'eliminar'].includes(accion)) volver(); else cargar(jornada)
  }
  async function invitar() {
    const r = await compartir(enlace)
    if (r) addToast(r === 'Copiado.' ? 'Enlace copiado.' : r)
  }
  function pronosticar() {
    if (mio.id !== currentTorneo?.id) setTorneoActual(mio.id)
    window.location.hash = `/pronosticos/${g.jornada}`
  }
  const alternar = c => setAbiertos(s => { const n = new Set(s); n.has(c) ? n.delete(c) : n.add(c); return n })

  return (
    <>
      <div className="section-header">
        <h2 className="section-title">{g.nombre}</h2>
        <div className="ajuste-botones">
          <button className="btn btn-sm btn-secondary" onClick={volver}>Mis grupos</button>
          {g.jornada && <button className="btn btn-sm btn-secondary" onClick={() => setTarjeta(true)}>Crear imagen</button>}
          <button className="btn btn-sm btn-primary" onClick={invitar}>Invitar</button>
        </div>
      </div>
      {error && <p className="cal-aviso" role="status">No se pudo actualizar. {error}</p>}
      {!g.jornada && <p className="modulo-intro">El torneo de este grupo ya no está publicado, así que no hay partidos que mostrar.</p>}

      <section className="panel">
        <h3>Tabla de la quiniela</h3>
        <table className="quiniela">
          <thead><tr><th>Lugar</th><th>Nombre</th><th>{g.jornada ? `J${g.jornada}` : ''}</th><th>Exactos</th><th>Puntos</th></tr></thead>
          <tbody>{g.tabla.map(f => (
            <tr key={f.uid} className={f.uid === authUser.id ? 'mio' : ''}><td>{f.lugar}</td><td>{f.nombre}</td><td>{f.jornada}</td><td>{f.exactos}</td><td>{f.puntos}</td></tr>
          ))}</tbody>
        </table>
        <p className="cal-vacio">El marcador exacto vale 3 puntos y atinar quién gana o que empatan vale 1. Cuentan los resultados oficiales de la app; mientras no estén, los que captura {esCreador ? 'tu cuenta, porque tú creaste el grupo' : g.creadorNombre}.</p>
      </section>

      {g.jornada && <section className="panel">
        <div className="panel-titulo">
          <h3>{g.torneoNombre}</h3>
          <select className="form-input form-input-sm" aria-label="Jornada" value={g.jornada} onChange={e => setJornada(Number(e.target.value))}>
            {g.jornadas.map(n => <option key={n} value={n}>Jornada {n}</option>)}
          </select>
        </div>
        {g.partidos.some(p => p.abierto) && (mio ? <button className="btn btn-sm btn-primary" onClick={pronosticar}>Escribir mis pronósticos</button>
          : <p className="cal-vacio">Borraste {g.torneoNombre} de tu cuenta. Recupéralo desde el historial en Ajustes para pronosticar.</p>)}
        {g.partidos.map(p => {
          const yo = p.pronosticos.find(x => x.uid === authUser.id)
          const suyos = g.comentarios.filter(c => c.partido === p.clave)
          const abierto = abiertos.has(p.clave)
          return (
            <article key={p.clave} className="grupo-partido">
              <div className="grupo-marcador">
                <span>{nombre(p.localId)} <LogoImg team={getTeamById(p.localId)} /></span>
                <strong>{p.jugado ? `${p.golesLocal}-${p.golesVisitante}` : 'vs'}</strong>
                <span><LogoImg team={getTeamById(p.visitanteId)} /> {nombre(p.visitanteId)}</span>
              </div>
              <small>{p.abierto ? fmtDate(p.fecha, p.hora) : p.jugado ? 'Terminado' : 'Cerrado, falta el resultado'}</small>
              {p.abierto
                ? <p className="cal-vacio">{yo ? `Tu pronóstico: ${yo.l}-${yo.v}. ` : 'Todavía no pronosticas. '}Ya pronosticaron {p.van} de {g.tabla.length}; se verán cuando empiece el partido.</p>
                : p.pronosticos.length ? <ul className="grupo-pronosticos">{[...p.pronosticos].sort((a, b) => (b.puntos || 0) - (a.puntos || 0)).map(x => (
                  <li key={x.uid} className={x.puntos ? 'acierto' : ''}>{personas.get(x.uid)} <strong>{x.l}-{x.v}</strong>{x.puntos !== null && <small>{x.puntos ? `+${x.puntos}` : '0'}</small>}</li>
                ))}</ul> : <p className="cal-vacio">Nadie pronosticó este partido.</p>}
              <button className="cal-link" aria-expanded={abierto} onClick={() => alternar(p.clave)}>{suyos.length ? plural(suyos.length, 'comentario', 'comentarios') : 'Comentar'}</button>
              {abierto && <Comentarios partido={p.clave} lista={suyos} personas={personas} esCreador={esCreador} hacer={hacer} />}
            </article>
          )
        })}
      </section>}

      <section className="panel">
        <h3>Integrantes</h3>
        <ul className="lista-simple">{g.tabla.map(f => (
          <li key={f.uid}><span>{f.nombre}{f.uid === g.creador && <small>Creó el grupo</small>}</span>
            {esCreador && f.uid !== authUser.id && <button className="cal-link" onClick={() => administrar('quitar', { persona: f.uid }, [`${f.nombre} dejará de ver el grupo y el enlace de invitación cambiará.`, 'Quitar del grupo', 'Quitar'], 'Listo, ya no está en el grupo.')}>Quitar</button>}</li>
        ))}</ul>
        <p className="cal-vacio">Quien tenga el enlace de invitación puede entrar. Compártelo solo con quien quieras en el grupo.</p>
        <div className="grupo-acciones">
          <button className="btn btn-sm btn-secondary" onClick={() => administrar('salir', {}, [esCreador && g.tabla.length > 1 ? 'Otra persona quedará a cargo del grupo. Tus comentarios se quedan.' : esCreador ? 'Eres la única persona, así que el grupo se borrará.' : 'Dejarás de ver la tabla y los comentarios.', 'Salir del grupo', 'Salir'], 'Saliste del grupo.')}>Salir del grupo</button>
          {esCreador && <button className="btn btn-sm btn-secondary" onClick={() => administrar('renovar', {}, ['El enlace anterior dejará de funcionar. Quienes ya están en el grupo se quedan.', 'Cambiar enlace', 'Cambiar'], 'El enlace cambió.')}>Cambiar enlace</button>}
          {esCreador && <button className="btn btn-sm btn-danger" onClick={() => administrar('eliminar', {}, ['Se borrarán la quiniela y los comentarios para todos. No se puede deshacer.', 'Eliminar grupo', 'Eliminar'], 'Grupo eliminado.')}>Eliminar grupo</button>}
        </div>
      </section>
      {tarjeta && <TarjetaModal grupo={g} onClose={() => setTarjeta(false)} />}
    </>
  )
}
