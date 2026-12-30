import { useEffect, useState } from 'react'
import { AbrirEnNavegador } from '../ajustes/Conexiones'
import { dentroDeOtraApp, instalable, instalada, instalar } from '../../utils/instalar'
import PwdInput from '../ui/PwdInput'
import { authLogin, authRecuperar, authRegister, authRestablecer } from '../../api/client'
import { useApp } from '../../context/AppContext'

/** Aparece solo si el navegador ofrece instalar la app. */
function InstalarAqui() {
  const [lista, setLista] = useState(instalable)
  useEffect(() => { const f = () => setLista(instalable()); window.addEventListener('instalable', f); return () => window.removeEventListener('instalable', f) }, [])
  return lista && !instalada() ? <button type="button" className="auth-enlace" onClick={() => instalar()}>Instalar la app en este dispositivo</button> : null
}

export default function AuthScreen() {
  const { login, addToast } = useApp()
  const [enlace] = useState(() => window.location.hash.match(/^#\/?restablecer\/(.+)$/)?.[1] || '')
  const [tab, setTab] = useState(enlace ? 'restablecer' : 'login')
  const [recordar, setRecordar] = useState(true)
  const [correo, setCorreo] = useState('')
  const [enviado, setEnviado] = useState(false)

  const [loginUser, setLoginUser] = useState('')
  const [loginPwd, setLoginPwd]   = useState('')
  const [loginErr, setLoginErr]   = useState('')
  const [loginBusy, setLoginBusy] = useState(false)

  const [regName, setRegName]   = useState('')
  const [regUser, setRegUser]   = useState('')
  const [regPwd, setRegPwd]     = useState('')
  const [regErr, setRegErr]     = useState('')
  const [regBusy, setRegBusy]   = useState(false)

  async function handleRecuperar(e) {
    e.preventDefault()
    setLoginBusy(true); setLoginErr('')
    const r = await authRecuperar(loginUser)
    setLoginBusy(false)
    if (r.error) setLoginErr(r.error); else setEnviado(true)
  }

  async function handleRestablecer(e) {
    e.preventDefault()
    setLoginBusy(true); setLoginErr('')
    const r = await authRestablecer(enlace, loginPwd)
    if (r.error) { setLoginErr(r.error); setLoginBusy(false); return }
    window.history.replaceState(null, '', window.location.pathname)
    await login(r.user)
    addToast('Contraseña actualizada.')
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoginBusy(true); setLoginErr('')
    const r = await authLogin(loginUser, loginPwd)
    if (r.error) { setLoginErr(r.error); setLoginBusy(false); return }
    await login(r.user, recordar)
    setLoginBusy(false)
  }

  async function handleRegister(e) {
    e.preventDefault()
    setRegBusy(true); setRegErr('')
    const r = await authRegister(regUser, regName, regPwd, correo)
    if (r.error) { setRegErr(r.error); setRegBusy(false); return }
    await login(r.user)
    setRegBusy(false)
  }

  return (
    <div className="auth-screen" style={{ display: 'flex' }}>
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo-wrap">
            <img src="/logo.svg" className="auth-logo-img" alt="" />
          </div>
          <h1 className="auth-title">Liga MX <small>by Eme</small></h1>
          <p className="auth-subtitle">Lleva el calendario, los resultados y la tabla de la temporada. Crea una cuenta solo para esta app.</p>
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab${tab === 'login' ? ' active' : ''}`} onClick={() => setTab('login')}>
            Iniciar sesión
          </button>
          <button className={`auth-tab${tab === 'register' ? ' active' : ''}`} onClick={() => setTab('register')}>
            Crear cuenta
          </button>
        </div>

        {tab === 'login' && (
          <form className="auth-form" onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">Usuario</label>
              <input type="text" className="form-input" placeholder="tu_usuario" autoComplete="username"
                value={loginUser} onChange={e => setLoginUser(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Contraseña</label>
              <PwdInput placeholder="••••••••" autoComplete="current-password"
                value={loginPwd} onChange={e => setLoginPwd(e.target.value)} />
            </div>
            {loginErr && <div className="auth-error">{loginErr}</div>}
            <label className="auth-recordar"><input type="checkbox" checked={recordar} onChange={e => setRecordar(e.target.checked)} /> Mantener la sesión abierta en este dispositivo</label>
            <button type="submit" className="btn btn-primary auth-submit" disabled={loginBusy}>
              {loginBusy ? 'Entrando…' : 'Entrar'}
            </button>
            <button type="button" className="auth-enlace" onClick={() => { setLoginErr(''); setTab('recuperar') }}>Olvidé mi contraseña</button>
          </form>
        )}

        {tab === 'recuperar' && (enviado
          ? <p className="auth-nota">Si esa cuenta existe y tiene un correo registrado, te llegará un enlace. Vence en una hora. Revisa también la carpeta de spam.</p>
          : (
            <form className="auth-form" onSubmit={handleRecuperar}>
              <div className="form-group">
                <label className="form-label" htmlFor="rec-usuario">Usuario o correo</label>
                <input id="rec-usuario" className="form-input" autoComplete="username" value={loginUser} onChange={e => setLoginUser(e.target.value)} />
              </div>
              {loginErr && <div className="auth-error">{loginErr}</div>}
              <button type="submit" className="btn btn-primary auth-submit" disabled={loginBusy}>{loginBusy ? 'Enviando…' : 'Enviarme un enlace'}</button>
            </form>
          ))}

        {tab === 'restablecer' && (
          <form className="auth-form" onSubmit={handleRestablecer}>
            <div className="form-group">
              <span className="form-label">Contraseña nueva <span className="form-hint">(mínimo 8 caracteres)</span></span>
              <PwdInput autoComplete="new-password" value={loginPwd} onChange={e => setLoginPwd(e.target.value)} />
            </div>
            {loginErr && <div className="auth-error">{loginErr}</div>}
            <button type="submit" className="btn btn-primary auth-submit" disabled={loginBusy}>{loginBusy ? 'Guardando…' : 'Guardar y entrar'}</button>
          </form>
        )}

        {tab === 'register' && (
          <form className="auth-form" onSubmit={handleRegister}>
            <div className="form-group">
              <label className="form-label">Nombre completo</label>
              <input type="text" className="form-input" placeholder="Juan Pérez" autoComplete="name"
                value={regName} onChange={e => setRegName(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">Nombre de usuario</label>
              <input type="text" className="form-input" placeholder="juan123" autoComplete="username"
                value={regUser} onChange={e => setRegUser(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reg-correo">Correo <span className="form-hint">(opcional, para recuperar tu contraseña)</span></label>
              <input id="reg-correo" type="email" className="form-input" autoComplete="email" value={correo} onChange={e => setCorreo(e.target.value)} />
            </div>
            <div className="form-group">
              <label className="form-label">
                Contraseña <span className="form-hint">(mínimo 8 caracteres)</span>
              </label>
              <PwdInput placeholder="••••••••" autoComplete="new-password"
                value={regPwd} onChange={e => setRegPwd(e.target.value)} />
            </div>
            {regErr && <div className="auth-error">{regErr}</div>}
            <button type="submit" className="btn btn-primary auth-submit" disabled={regBusy}>
              {regBusy ? 'Creando cuenta…' : 'Crear cuenta'}
            </button>
          </form>
        )}

        {dentroDeOtraApp() ? <AbrirEnNavegador /> : <InstalarAqui />}
        <p className="auth-aviso">Proyecto personal de Eme, no afiliado a la Liga MX ni a sus clubes.</p>
      </div>
    </div>
  )
}
