import { useEffect, useLayoutEffect, useState } from 'react'
import { useApp } from './context/AppContext'
import { MODULOS, moduloDeHash, paramDeHash } from './modules'
import { actualizarAvisos, preferencias, programarRecordatorio } from './utils/avisos'

import AuthScreen      from './components/auth/AuthScreen'
import Sidebar         from './components/layout/Sidebar'
import Modulo          from './components/layout/Modulo'
import ToastContainer  from './components/ui/Toast'
import ConfirmDialog   from './components/ui/ConfirmDialog'
import TorneosModal    from './components/modals/TorneosModal'
import WelcomeModal    from './components/modals/WelcomeModal'
import Buscador        from './components/Buscador'
import Tour            from './components/tour/Tour'

export default function App() {
  const { authUser, esNuevo, reanudando, ajustes, currentTorneo, toasts, confirmState, resolveConfirm } = useApp()

  const [activo,      setActivo]      = useState(moduloDeHash)
  const [param,       setParam]       = useState(paramDeHash)
  const [buscando,    setBuscando]    = useState(false)
  const [visitados,   setVisitados]   = useState(() => new Set([moduloDeHash()]))
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [torneosOpen, setTorneosOpen] = useState(false)
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [tourActive,  setTourActive]  = useState(false)
  const [tourStep,    setTourStep]    = useState(0)

  useEffect(() => {
    const alCambiar = () => {
      const id = moduloDeHash()
      setActivo(id)
      setParam(paramDeHash())
      setVisitados(prev => (prev.has(id) ? prev : new Set(prev).add(id)))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', alCambiar)
    return () => window.removeEventListener('hashchange', alCambiar)
  }, [])

  // Al entrar sin una dirección concreta se abre el módulo que eligió el usuario
  useEffect(() => {
    if (authUser && !window.location.hash) window.location.hash = `/${ajustes.moduloInicial}`
  }, [authUser?.id])

  useEffect(() => { setWelcomeOpen(!!authUser && esNuevo) }, [authUser?.id, esNuevo])

  // Ctrl+K o / abren el buscador, salvo que se esté escribiendo
  useLayoutEffect(() => {
    if (!authUser) return
    const tecla = e => {
      const k = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'
      if (!k && (e.key !== '/' || e.target.closest('input, textarea, select'))) return
      if (document.querySelector('.modal-backdrop')) return
      e.preventDefault(); setBuscando(true)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [authUser?.id])

  useEffect(() => { if (authUser) actualizarAvisos(preferencias(ajustes)).catch(() => {}) }, [authUser?.id, ajustes.equipo, ajustes.avisoEquipo, ajustes.avisoQuiniela, ajustes.avisoGrupos])
  useEffect(() => (authUser && ajustes.equipo && ajustes.avisoEquipo ? programarRecordatorio(currentTorneo, ajustes.equipo) : undefined), [authUser?.id, ajustes.equipo, ajustes.avisoEquipo, currentTorneo])

  if (reanudando) return <><div className="modulo-estado abriendo">Abriendo tus torneos…</div><ToastContainer toasts={toasts} /></>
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
        onBuscar={() => { setMenuAbierto(false); setBuscando(true) }}
        onOpenTorneos={() => { setMenuAbierto(false); setTorneosOpen(true) }}
      />

      <div className="app-contenido">
        <div className="barra-movil">
          <button className="btn btn-sm btn-secondary" aria-expanded={menuAbierto} aria-controls="sidebar" onClick={() => setMenuAbierto(true)}>Menú</button>
          <span>{MODULOS.find(m => m.id === activo).nombre}</span>
          <button className="btn btn-sm btn-secondary" onClick={() => setBuscando(true)}>Buscar</button>
        </div>
        <main className="main">
          {MODULOS.filter(m => visitados.has(m.id)).map(({ id, nombre, Componente }) => (
            <Modulo key={id} nombre={nombre} activo={id === activo}>
              <Componente isActive={id === activo} param={id === activo ? param : ''} />
            </Modulo>
          ))}
        </main>
      </div>

      {buscando && <Buscador onClose={() => setBuscando(false)} onIr={ir} />}

      <TorneosModal isOpen={torneosOpen} onClose={() => setTorneosOpen(false)} />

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
