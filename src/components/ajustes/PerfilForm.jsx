import { useRef, useState } from 'react'
import PwdInput from '../ui/PwdInput'
import Avatar from '../ui/Avatar'
import { authUpdate } from '../../api/client'
import { useApp } from '../../context/AppContext'

/** Recorta y reduce la foto a 256 px para que la cuenta cargue rápido. */
async function reducir(file) {
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    await new Promise((bien, mal) => { img.onload = bien; img.onerror = mal; img.src = url })
  } finally { URL.revokeObjectURL(url) }
  const lado = Math.min(img.width, img.height)
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
  c.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256)
  const webp = c.toDataURL('image/webp', 0.85)
  return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.85) // Safari no crea webp
}

export default function PerfilForm() {
  const { authUser, setAuthUser, addToast } = useApp()
  const [name, setName] = useState(authUser.name)
  const [username, setUsername] = useState(authUser.username)
  const [email, setEmail] = useState(authUser.email || '')
  const [password, setPassword] = useState('')
  const [foto, setFoto] = useState(undefined) // undefined = sin cambios, null = quitar
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const vista = foto !== undefined ? { ...authUser, avatar: foto } : authUser

  function handleFile(e) {
    const file = e.target.files[0]
    if (!file) return
    reducir(file).then(setFoto, () => setError('No se pudo leer esa imagen.'))
    e.target.value = ''
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const updates = { name, username, email }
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
        <label className="form-group"><span className="form-label">Correo <span className="form-hint">(para recuperar tu contraseña)</span></span>
          <input className="form-input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
        <div className="form-group"><span className="form-label">Nueva contraseña <span className="form-hint">(mínimo 8; vacía para no cambiarla)</span></span>
          <PwdInput autoComplete="new-password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} /></div>
      </div>
      {error && <div className="auth-error">{error}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar perfil'}</button>
    </form>
  )
}
