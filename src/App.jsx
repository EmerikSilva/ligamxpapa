import { useEffect, useState } from 'react'
import { useApp } from './context/AppContext'
import { MODULOS, moduloDeHash } from './modules'

import AuthScreen      from './components/auth/AuthScreen'
import Sidebar         from './components/layout/Sidebar'
import Modulo          from './components/layout/Modulo'
import ToastContainer  from './components/ui/Toast'
import ConfirmDialog   from './components/ui/ConfirmDialog'
import TorneosModal    from './components/modals/TorneosModal'
import ProfileModal    from './components/modals/ProfileModal'
import WelcomeModal    from './components/modals/WelcomeModal'
import Tour            from './components/tour/Tour'

export default function App() {
  const { authUser, esNuevo, toasts, confirmState, resolveConfirm } = useApp()

  const [activo,      setActivo]      = useState(moduloDeHash)
  const [visitados,   setVisitados]   = useState(() => new Set([moduloDeHash()]))
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [torneosOpen, setTorneosOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [tourActive,  setTourActive]  = useState(false)
  const [tourStep,    setTourStep]    = useState(0)

  useEffect(() => {
    const alCambiar = () => {
      const id = moduloDeHash()
      setActivo(id)
      setVisitados(prev => (prev.has(id) ? prev : new Set(prev).add(id)))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  useEffect(() => { setWelcomeOpen(!!authUser && esNuevo) }, [authUser?.id, esNuevo])

  if (!authUser) return <><AuthScreen /><ToastContainer toasts={toasts} /></>

  function ir(id) {
    window.location.hash = `/${id}`
    setMenuAbierto(false)
  }

  return (
    <div className="app">
      <Sidebar
        activo={activo}
        abierto={menuAbierto}
        onCerrar={() => setMenuAbierto(false)}
        onIr={ir}
        onOpenTorneos={() => { setMenuAbierto(false); setTorneosOpen(true) }}
        onOpenProfile={() => { setMenuAbierto(false); setProfileOpen(true) }}
      />

      <div className="app-contenido">
        <div className="barra-movil">
          <button className="btn btn-sm btn-secondary" aria-expanded={menuAbierto} aria-controls="sidebar" onClick={() => setMenuAbierto(true)}>Menú</button>
          <span>{MODULOS.find(m => m.id === activo).nombre}</span>
        </div>
        <main className="main">
          {MODULOS.filter(m => visitados.has(m.id)).map(({ id, nombre, Componente }) => (
            <Modulo key={id} nombre={nombre} activo={id === activo}>
              <Componente isActive={id === activo} />
            </Modulo>
          ))}
        </main>
      </div>

      <TorneosModal isOpen={torneosOpen} onClose={() => setTorneosOpen(false)} />
      <ProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />

      <WelcomeModal
        isOpen={welcomeOpen}
        onClose={() => setWelcomeOpen(false)}
        onTour={() => { setWelcomeOpen(false); setTourStep(0); setTourActive(true) }}
      />

      <Tour
        isActive={tourActive}
        step={tourStep}
        onNext={() => setTourStep(s => s + 1)}
        onPrev={() => setTourStep(s => s - 1)}
        onEnd={() => { setTourActive(false); setMenuAbierto(false) }}
        onTabChange={id => { window.location.hash = `/${id}` }}
        onMenu={setMenuAbierto}
      />

      <ToastContainer toasts={toasts} />

      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          msg={confirmState.msg}
          okLabel={confirmState.okLabel}
          okClass={confirmState.okClass}
          onConfirm={() => resolveConfirm(true)}
          onCancel={() => resolveConfirm(false)}
        />
      )}
    </div>
  )
}
