import { useState } from 'react'
import Avatar from '../ui/Avatar'
import { MODULOS } from '../../modules'
import { useApp } from '../../context/AppContext'

const GRUPOS = [...new Set(MODULOS.filter(m => !m.oculto).map(m => m.grupo))]

export default function Sidebar({ activo, abierto, onCerrar, onIr, onOpenTorneos }) {
  const { authUser, currentTorneo, torneoData, setTorneoActual, logout } = useApp()
  const [sinLogo, setSinLogo] = useState(false)
  const partidos = (currentTorneo?.jornadas || []).flatMap(j => j.partidos)

  return (
    <>
      {abierto && <div className="sidebar-fondo" onClick={onCerrar} />}
      <aside className={`sidebar${abierto ? ' abierto' : ''}`} id="sidebar">
        <div className="side-marca">
          {!sinLogo && <img src="https://upload.wikimedia.org/wikipedia/commons/f/f8/MX_logo.png" alt="" onError={() => setSinLogo(true)} />}
          <span>Liga MX <small>by Eme</small></span>
        </div>

        <div className="side-torneo" id="torneo-selector-wrap">
          <label htmlFor="side-torneo-select">Torneo</label>
          <select id="side-torneo-select" className="form-input form-input-sm" value={currentTorneo?.id || ''} onChange={e => setTorneoActual(e.target.value)}>
            {torneoData.torneos.length
              ? torneoData.torneos.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)
              : <option value="">Sin torneos</option>}
          </select>
          <div className="side-torneo-pie">
            <span>{partidos.filter(p => p.jugado).length} de {partidos.length} jugados</span>
            <button id="btn-manage-torneos" onClick={onOpenTorneos}>Gestionar</button>
          </div>
        </div>

        <nav className="side-nav" aria-label="Módulos">
          {GRUPOS.map(g => (
            <div key={g} className="side-grupo">
              <span className="side-grupo-titulo">{g}</span>
              {MODULOS.filter(m => m.grupo === g).map(m => (
                <button key={m.id} data-tab={m.id} className={`side-item${activo === m.id ? ' activo' : ''}`}
                  aria-current={activo === m.id ? 'page' : undefined} onClick={() => onIr(m.id)}>
                  {m.icono}{m.nombre}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="side-usuario">
          <button id="side-perfil" className={`side-perfil${activo === 'ajustes' ? ' activo' : ''}`} aria-current={activo === 'ajustes' ? 'page' : undefined} onClick={() => onIr('ajustes')}>
            <Avatar user={authUser} />
            <span><strong>{authUser.name}</strong><small>Perfil y ajustes</small></span>
          </button>
          <button className="side-salir" onClick={logout}>Salir</button>
        </div>
      </aside>
    </>
  )
}
