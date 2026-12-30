import { useEffect, useState } from 'react'
import Interruptor from '../ui/Interruptor'
import { pedirSuscripcion, probarAviso } from '../../api/client'
import { activarAvisos, avisosActivos, desactivarAvisos, preferencias, soportaAvisos } from '../../utils/avisos'
import { comoInstalar, dentroDeOtraApp, enIphone, enlaceAlNavegador, instalable, instalada, instalar } from '../../utils/instalar'
import { compartir, copiar } from '../../utils/compartir'
import { getTeamById } from '../../data/teams'
import { useApp } from '../../context/AppContext'

/** `breve`: solo el botón para activar, sin elegir cuáles. */
export function Avisos({ breve }) {
  const { ajustes, addToast } = useApp()
  const [activo, setActivo] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { avisosActivos().then(setActivo, () => {}) }, [])
  async function cambiar() {
    setBusy(true)
    const error = activo ? await desactivarAvisos() : await activarAvisos(preferencias(ajustes))
    setBusy(false)
    if (error) { addToast(error, 'error'); return }
    setActivo(!activo)
    addToast(activo ? 'Avisos desactivados.' : 'Avisos activados en este dispositivo.')
  }
  async function probar() {
    setBusy(true)
    const { error } = await probarAviso()
    setBusy(false)
    addToast(error || 'Aviso enviado. Debe llegar en unos segundos.', error ? 'error' : 'success')
  }
  const primeroInstalar = !dentroDeOtraApp() && enIphone() && !instalada()
  return (
    <>
      <div className="ajuste">
        <span><strong>Avisos en este dispositivo</strong>
          <small>{primeroInstalar ? 'En iPhone y iPad, primero instala la app y ábrela desde su icono.' : !soportaAvisos() ? dentroDeOtraApp() ? 'Primero abre la página en tu navegador.' : 'Este navegador no permite avisos.' : activo ? 'Activados. Al cerrar sesión se desactivan aquí.' : 'Tus partidos, la quiniela y los comentarios de tus grupos, aunque la app esté cerrada.'}</small></span>
        <span className="ajuste-botones">
          {activo && <button className="btn btn-sm btn-secondary" disabled={busy} onClick={probar}>Probar</button>}
          {(activo || soportaAvisos()) && <button className={`btn btn-sm ${activo ? 'btn-secondary' : 'btn-primary'}`} disabled={busy} onClick={cambiar}>{activo ? 'Desactivar' : 'Activar'}</button>}
        </span>
      </div>
      {activo && !breve && <>
        <Interruptor clave="avisoEquipo" titulo={`Partidos de ${getTeamById(ajustes.equipo)?.name || 'mi equipo'}`} disabled={!ajustes.equipo} detalle={ajustes.equipo ? 'El día que juega, antes de empezar y cuando se publica el resultado.' : 'Primero elige tu equipo.'} />
        <Interruptor clave="avisoQuiniela" titulo="Quiniela" detalle="Si te falta pronosticar un partido y cuando sumas puntos." />
        <Interruptor clave="avisoGrupos" titulo="Grupos" detalle="Comentarios nuevos y quién entra a los grupos que creaste." />
      </>}
    </>
  )
}

/** Aparece cuando la página se abrió dentro de otra app, como Instagram o Facebook. */
export function AbrirEnNavegador() {
  const { addToast } = useApp()
  const enlace = enlaceAlNavegador()
  return (
    <div className="ajuste">
      <span><strong>Ábrela en tu navegador</strong>
        <small>Estás dentro de otra app, donde no se puede instalar ni recibir avisos. {enlace ? 'Pásala a tu navegador con el botón.' : 'Toca el menú de esta pantalla y elige Abrir en el navegador, o copia la dirección y pégala en Safari.'}</small></span>
      <span className="ajuste-botones">
        {enlace && <a className="btn btn-sm btn-primary" href={enlace}>Abrir</a>}
        <button type="button" className="btn btn-sm btn-secondary" onClick={async () => { const ok = await copiar(window.location.origin); addToast(ok ? 'Dirección copiada.' : `No se pudo copiar. La dirección es ${window.location.host}`, ok ? 'success' : 'error') }}>Copiar dirección</button>
      </span>
    </div>
  )
}

export function Instalar() {
  const [lista, setLista] = useState(instalable)
  useEffect(() => { const f = () => setLista(instalable()); window.addEventListener('instalable', f); return () => window.removeEventListener('instalable', f) }, [])
  if (dentroDeOtraApp()) return <AbrirEnNavegador />
  return (
    <div className="ajuste">
      <span><strong>Instalar la app</strong>
        <small>{instalada() ? 'Ya la estás usando como app.' : lista ? 'Se abre desde su propio icono y funciona sin internet.' : comoInstalar()}</small></span>
      {lista && !instalada() && <button className="btn btn-sm btn-primary" onClick={() => instalar()}>Instalar</button>}
    </div>
  )
}

export function Suscripcion() {
  const { ajustes, addToast } = useApp()
  const [url, setUrl] = useState('')
  async function pedir() {
    const r = await pedirSuscripcion()
    if (r.url) setUrl(r.url); else addToast(r.error, 'error')
  }
  return (
    <>
      <div className="ajuste">
        <span><strong>Calendario que se actualiza solo</strong><small>{ajustes.equipo ? 'Los partidos de tu equipo' : 'Todos los partidos'} en Google, Apple u Outlook. Los cambios de horario llegan solos; Google puede tardar hasta un día.</small></span>
        {!url && <button className="btn btn-sm btn-secondary" onClick={pedir}>Obtener enlace</button>}
      </div>
      {url && (
        <div className="suscripcion">
          <input className="form-input form-input-sm" readOnly aria-label="Dirección del calendario" value={url} onFocus={e => e.target.select()} />
          <div className="ajuste-botones inicio-izq">
            <a className="btn btn-sm btn-primary" href={`https://calendar.google.com/calendar/r?cid=${encodeURIComponent(url.replace(/^https?/, 'webcal'))}`} target="_blank" rel="noreferrer">Google</a>
            <a className="btn btn-sm btn-secondary" href={url.replace(/^https?/, 'webcal')}>Apple u Outlook</a>
            <button className="btn btn-sm btn-secondary" onClick={async () => { const r = await compartir(url); if (r) addToast(r) }}>Copiar</button>
          </div>
          <p className="cal-vacio">Quien tenga este enlace puede ver esos partidos y sus resultados, nada más.</p>
        </div>
      )}
    </>
  )
}

export function Historial() {
  const { torneoData, deshacer, addToast } = useApp()
  const [todos, setTodos] = useState(false)
  const h = torneoData.historial || []
  if (!h.length) return <p className="cal-vacio">Aquí aparecerán tus cambios de resultados, jornadas y torneos para que puedas volver atrás.</p>
  return (
    <>
      {(todos ? h : h.slice(0, 6)).map(e => (
        <div key={e.id} className="ajuste">
          <span><strong>{e.texto}</strong><small>{[!e.borrado && e.torneo, new Date(e.ts).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })].filter(Boolean).join(', ')}</small></span>
          <button className="btn btn-sm btn-secondary" disabled={e.borrado ? torneoData.torneos.some(t => t.id === e.torneoId) : !torneoData.torneos.some(t => t.id === e.torneoId)} onClick={() => { deshacer(e.id); addToast('Se volvió atrás.', 'info') }}>{e.borrado ? 'Recuperar' : 'Volver atrás'}</button>
        </div>
      ))}
      {h.length > 6 && <button className="btn btn-sm btn-ghost" onClick={() => setTodos(!todos)}>{todos ? 'Ver menos' : `Ver los ${h.length}`}</button>}
    </>
  )
}
