import { useEffect, useState } from 'react'
import { pedirSuscripcion } from '../../api/client'
import { activarAvisos, avisosActivos, desactivarAvisos, soportaAvisos } from '../../utils/avisos'
import { instalable, instalar } from '../../utils/instalar'
import { compartir } from '../../utils/compartir'
import { getTeamById } from '../../data/teams'
import { useApp } from '../../context/AppContext'

const enIphone = /iphone|ipad/i.test(navigator.userAgent)
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true

export function Avisos() {
  const { ajustes, addToast } = useApp()
  const [activo, setActivo] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { avisosActivos().then(setActivo, () => {}) }, [])
  const puede = soportaAvisos() && !!ajustes.equipo
  async function cambiar() {
    setBusy(true)
    const error = activo ? await desactivarAvisos() : await activarAvisos(ajustes.equipo)
    setBusy(false)
    if (error) { addToast(error, 'error'); return }
    setActivo(!activo)
    addToast(activo ? 'Avisos desactivados.' : 'Avisos activados en este dispositivo.')
  }
  return (
    <div className="ajuste">
      <span><strong>Avisos de {getTeamById(ajustes.equipo)?.name || 'mi equipo'}</strong>
        <small>{!soportaAvisos() ? (enIphone ? 'En iPhone, primero instala la app en tu pantalla de inicio.' : 'Este navegador no permite avisos.') : !ajustes.equipo ? 'Primero elige tu equipo.' : 'El día que juega y cuando se publica su resultado. Con la app abierta, también una hora antes.'}</small></span>
      <button className="btn btn-sm btn-secondary" disabled={busy || (!puede && !activo)} onClick={cambiar}>{activo ? 'Desactivar' : 'Activar'}</button>
    </div>
  )
}

export function Instalar() {
  const [lista, setLista] = useState(instalable)
  useEffect(() => { const f = () => setLista(instalable()); window.addEventListener('instalable', f); return () => window.removeEventListener('instalable', f) }, [])
  return (
    <div className="ajuste">
      <span><strong>Instalar la app</strong>
        <small>{instalada() ? 'Ya la estás usando como app.' : lista ? 'Se abre desde su propio icono y funciona sin internet.' : enIphone ? 'En Safari toca Compartir y luego Agregar a inicio.' : 'Búscala en el menú de tu navegador como Instalar app o Agregar a pantalla de inicio.'}</small></span>
      {lista && !instalada() && <button className="btn btn-sm btn-secondary" onClick={() => instalar()}>Instalar</button>}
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
