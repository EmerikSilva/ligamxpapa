import { useRef, useState } from 'react'
import PwdInput from '../ui/PwdInput'
import Avatar from '../ui/Avatar'
import { authUpdate } from '../../api/client'
import { useApp } from '../../context/AppContext'

export default function PerfilForm() {
  const { authUser, setAuthUser, addToast } = useApp()
  const [name, setName] = useState(authUser.name)
  const [username, setUsername] = useState(authUser.username)
  const [password, setPassword] = useState('')
  const [foto, setFoto] = useState(undefined) // undefined = sin cambios, null = quitar
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const vista = foto !== undefined ? { ...authUser, avatar: foto } : authUser

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = ev => setFoto(ev.target.result)
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const updates = { name, username }
    if (password) updates.password = password
    if (foto !== undefined) updates.avatar = foto
    setBusy(true); setError('')
    const r = await authUpdate(updates)
    setBusy(false)
    if (r.error) { setError(r.error); return }
    setAuthUser(r.user)
    setFoto(undefined)
    setPassword('')
    addToast('Perfil actualizado.')
  }

  return (
    <form className="perfil-form" onSubmit={handleSubmit}>
      <div className="perfil-foto">
        <Avatar key={vista.avatar || 'sin'} user={vista} large />
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={handleFile} />
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => fileRef.current?.click()}>Cambiar foto</button>
        {vista.avatar && <button type="button" className="btn btn-sm btn-danger-ghost" onClick={() => setFoto(null)}>Quitar foto</button>}
      </div>
      <div className="perfil-campos">
        <label className="form-group"><span className="form-label">Nombre completo</span>
          <input className="form-input" autoComplete="name" value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="form-group"><span className="form-label">Nombre de usuario</span>
          <input className="form-input" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} /></label>
        <div className="form-group"><span className="form-label">Nueva contraseña <span className="form-hint">(vacía para no cambiarla)</span></span>
          <PwdInput autoComplete="new-password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} /></div>
      </div>
      {error && <div className="auth-error">{error}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar perfil'}</button>
    </form>
  )
}
