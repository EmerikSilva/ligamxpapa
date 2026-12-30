import { useState } from 'react'

const COLORES = ['#7a4b52', '#7a5f3e', '#44694f', '#3f6480', '#65527d', '#7d4d6b', '#3f6f6a', '#4d5c86']

function iniciales(name) {
  return (name || '?').split(' ').map(w => w[0] || '').join('').slice(0, 2).toUpperCase()
}
function color(id) {
  let h = 0
  for (const c of (id || '')) h = (Math.imul(31, h) + c.charCodeAt(0)) | 0
  return COLORES[Math.abs(h) % COLORES.length]
}

export default function Avatar({ user, large = false }) {
  const [err, setErr] = useState(false)
  const cls = `avatar${large ? ' avatar-lg' : ''}`
  if (user.avatar && !err) return <img src={user.avatar} className={cls} alt="" onError={() => setErr(true)} />
  return <span className={cls} style={{ background: color(user.id) }}>{iniciales(user.name)}</span>
}
