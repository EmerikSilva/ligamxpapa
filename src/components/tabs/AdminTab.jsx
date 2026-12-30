import { useState } from 'react'
import { publicarTorneo, retirarTorneo } from '../../api/client'
import { useApp } from '../../context/AppContext'

export default function AdminTab({ isActive }) {
  const { authUser, torneoData, currentTorneo, publicados, addToast, confirm, sincronizar } = useApp()
  const [id, setId] = useState('')
  const [activar, setActivar] = useState(false)
  const [conResultados, setConResultados] = useState(true)
  const [busy, setBusy] = useState(false)
  const [lista, setLista] = useState(null)
  if (!isActive) return null
  if (!authUser.esAdmin) return <div id="tab-admin" className="modulo-estado"><p>Esta sección es solo para administradores.</p></div>
  const torneo = torneoData.torneos.find(t => t.id === id) || currentTorneo
  const publicos = lista || publicados()
  const partidos = (torneo?.jornadas || []).flatMap(j => j.partidos)

  async function publicar() {
    if (!await confirm(`Todas las cuentas recibirán ${torneo.nombre} con ${partidos.length} partidos. Los resultados que cada quien ya capturó no cambian.`, 'Publicar para todos', 'Publicar', 'btn-primary')) return
    setBusy(true)
    const r = await publicarTorneo({ torneo, activar, conResultados })
    setBusy(false)
    if (r.error) { addToast(r.error, 'error'); return }
    setLista(r.lista)
    addToast(r.avisados ? `Publicado. Se enviaron ${r.avisados} avisos.` : 'Publicado para todas las cuentas.')
    sincronizar()
  }
  async function retirar(p) {
    if (!await confirm(`${p.torneo.nombre} ya no llegará a cuentas nuevas. Quienes ya lo tienen lo conservan.`, 'Dejar de publicar', 'Dejar de publicar')) return
    const r = await retirarTorneo(p.torneo.id)
    if (r.error) addToast(r.error, 'error'); else { setLista(r.lista); addToast('Ya no se publica.') }
  }

  return (
    <div id="tab-admin">
      <div className="section-header"><h2 className="section-title">Administración</h2></div>
      <p className="modulo-intro">Arma el torneo en tu cuenta como cualquier otro y publícalo aquí. Vuelve a publicarlo cuando cambien horarios o resultados.</p>
      <section className="panel">
        <h3>Publicar un torneo</h3>
        {torneo ? <>
          <label className="ajuste"><span><strong>Torneo</strong><small>{partidos.length} partidos, {partidos.filter(p => p.jugado).length} con resultado</small></span>
            <select className="form-input form-input-sm" value={torneo.id} onChange={e => setId(e.target.value)}>{torneoData.torneos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}</select></label>
          <label className="ajuste"><span><strong>Incluir mis resultados</strong><small>Llenan los partidos que cada quien no haya capturado y avisan a los seguidores del equipo.</small></span><input type="checkbox" checked={conResultados} onChange={e => setConResultados(e.target.checked)} /></label>
          <label className="ajuste"><span><strong>Ponerlo como torneo activo</strong><small>Solo la primera vez que lo reciben.</small></span><input type="checkbox" checked={activar} onChange={e => setActivar(e.target.checked)} /></label>
          <button className="btn btn-primary" disabled={busy} onClick={publicar}>{busy ? 'Publicando…' : 'Publicar para todos'}</button>
        </> : <p className="cal-vacio">Crea primero un torneo.</p>}
      </section>
      <section className="panel">
        <h3>Publicados</h3>
        {publicos.length ? publicos.map(p => (
          <div key={p.torneo.id} className="ajuste"><span><strong>{p.torneo.nombre}</strong><small>Última publicación: {new Date(p.version).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</small></span>
            <button className="btn btn-sm btn-danger-ghost" onClick={() => retirar(p)}>Dejar de publicar</button></div>
        )) : <p className="cal-vacio">Todavía no publicas ninguno.</p>}
      </section>
    </div>
  )
}
