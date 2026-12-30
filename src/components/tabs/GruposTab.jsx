import { useCallback, useEffect, useState } from 'react'
import Grupo from '../grupos/Grupo'
import { pedirGrupos } from '../../api/client'
import { idComun } from '../../hooks/useQuiniela'
import { useApp } from '../../context/AppContext'

const abrir = id => { window.location.hash = `/grupos/${id}` }
const personas = n => `${n} ${n === 1 ? 'persona' : 'personas'}`

function Invitacion({ id, codigo }) {
  const { addToast } = useApp()
  const [inv, setInv] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    let vivo = true
    pedirGrupos('invitacion', { id, codigo }).then(r => { if (vivo) r.dentro ? window.location.replace(`#/grupos/${id}`) : setInv(r) })
    return () => { vivo = false }
  }, [id, codigo])
  async function unirme() {
    setOcupado(true)
    const r = await pedirGrupos('unirse', { id, codigo })
    setOcupado(false)
    if (r.error) addToast(r.error, 'error')
    else window.location.replace(`#/grupos/${id}`)
  }
  if (!inv) return <div className="modulo-estado"><p>Abriendo la invitación…</p></div>
  if (inv.error) return <div className="modulo-estado"><p>{inv.error}</p><button className="btn btn-sm btn-secondary" onClick={() => abrir('')}>Ver mis grupos</button></div>
  return (
    <section className="panel">
      <h3>Te invitaron a {inv.nombre}</h3>
      <p className="modulo-intro">Lo creó {inv.creador} para {inv.torneoNombre || 'un torneo'} y tiene {personas(inv.miembros)}. Al entrar, el grupo verá tu nombre, tus puntos y tus comentarios. Tus pronósticos se verán hasta que empiece cada partido.</p>
      <div className="grupo-acciones">
        <button className="btn btn-primary" disabled={ocupado} onClick={unirme}>Entrar al grupo</button>
        <button className="btn btn-ghost" onClick={() => abrir('')}>Ahora no</button>
      </div>
    </section>
  )
}

function MisGrupos() {
  const { currentTorneo, addToast } = useApp()
  const [d, setD] = useState(null)
  const [nombre, setNombre] = useState('')
  const [torneo, setTorneo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(() => pedirGrupos('lista').then(setD), [])
  useEffect(() => { cargar() }, [cargar])

  if (!d) return <div className="modulo-estado"><p>Abriendo tus grupos…</p></div>
  if (d.error) return <div className="modulo-estado"><p>{d.error}</p><button className="btn btn-sm btn-secondary" onClick={cargar}>Reintentar</button></div>
  const elegido = torneo || d.torneos.find(t => t.id === idComun(currentTorneo))?.id || d.torneos[0].id

  async function crear(e) {
    e.preventDefault()
    if (!nombre.trim() || ocupado) return
    setOcupado(true)
    const r = await pedirGrupos('crear', { nombre, torneo: elegido })
    setOcupado(false)
    if (r.error) addToast(r.error, 'error'); else abrir(r.id)
  }
  return (
    <>
      <p className="modulo-intro">Compite con tu familia o tus amigos: cada quien pronostica, los puntos se reparten solos y pueden comentar cada partido.</p>
      {d.grupos.length > 0 && <section className="panel">
        <h3>Mis grupos</h3>
        <ul className="lista-simple">{d.grupos.map(g => (
          <li key={g.id}><span><a href={`#/grupos/${g.id}`}>{g.nombre}</a><small>{g.torneoNombre ? `${g.torneoNombre}, ` : ''}{personas(g.miembros)}</small></span>{g.mio && <small>Lo creaste tú</small>}</li>
        ))}</ul>
      </section>}
      <form className="panel grupo-nuevo" onSubmit={crear}>
        <h3>Crear un grupo</h3>
        <label>Nombre<input className="form-input" type="text" maxLength={40} placeholder="La familia" value={nombre} onChange={e => setNombre(e.target.value)} /></label>
        <label>Torneo<select className="form-input" value={elegido} onChange={e => setTorneo(e.target.value)}>{d.torneos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
        <button className="btn btn-primary" disabled={!nombre.trim() || ocupado}>Crear grupo</button>
        <p className="cal-vacio">Después podrás invitar con un enlace. Para entrar al grupo de alguien más, abre el enlace que te mandó.</p>
      </form>
    </>
  )
}

export default function GruposTab({ isActive, param }) {
  if (!isActive) return null
  const [id, codigo] = param.split('.')
  // #/grupos/<id>, #/grupos/<id>.<jornada> (desde un aviso) o #/grupos/<id>.<código> (invitación)
  return (
    <div id="tab-grupos">
      {id && (!codigo || /^\d{1,2}$/.test(codigo)) ? <Grupo key={param} id={id} inicial={Number(codigo) || null} /> : <>
        <div className="section-header"><h2 className="section-title">Grupos</h2></div>
        {codigo ? <Invitacion key={param} id={id} codigo={codigo} /> : <MisGrupos />}
      </>}
    </div>
  )
}
