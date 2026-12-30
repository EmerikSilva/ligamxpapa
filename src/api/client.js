let _token = null

export const getToken   = () => _token
export const setToken   = t  => { _token = t }
export const clearToken = () => { _token = null }

const SIN_CONEXION = 'Sin conexión. Verifica tu internet.'

async function pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
  let r
  try {
    r = await fetch(`/api/${ruta}`, {
      method: metodo,
      headers: { ...(cuerpo ? { 'Content-Type': 'application/json' } : {}), ...(_token ? { Authorization: `Bearer ${_token}` } : {}) },
      body: cuerpo && JSON.stringify(cuerpo),
    })
  } catch { return { estado: 0, error: SIN_CONEXION } }
  const json = await r.json().catch(() => null)
  if (json === null) return { estado: r.ok ? 502 : r.status, error: 'El servidor no respondió como se esperaba. Intenta de nuevo.' }
  return { ...json, estado: r.status, ...(r.ok ? {} : { error: json.error || 'El servidor no pudo completar la acción.' }) }
}

async function conToken(cuerpo) {
  const r = await pedir('auth', { metodo: 'POST', cuerpo })
  if (r.token) setToken(r.token)
  return r
}
export const authLogin = (username, password) => conToken({ action: 'login', username, password })
export const authRegister = (username, name, password, email) => conToken({ action: 'register', username, name, password, email })
export const authRestablecer = (enlace, password) => conToken({ action: 'restablecer', enlace, password })
export const authRecuperar = username => pedir('auth', { metodo: 'POST', cuerpo: { action: 'recuperar', username } })
export const authUpdate = updates => (_token ? pedir('auth', { metodo: 'POST', cuerpo: { action: 'update', token: _token, updates } }) : Promise.resolve({ error: 'Sesión inválida.' }))

export const pedirDatos = () => pedir('data?v=2')
export const enviarDatos = (datos, rev) => pedir('data?v=2', { metodo: 'POST', cuerpo: { datos, rev } })

export const pedirSuscripcion = () => pedir('calendario')
export const publicarTorneo = cuerpo => pedir('publicado', { metodo: 'POST', cuerpo })
export const retirarTorneo = id => pedir('publicado', { metodo: 'DELETE', cuerpo: { id } })

export const pedirGrupos = (action, datos) => pedir('grupos', { metodo: 'POST', cuerpo: { ...datos, action } })

export const claveDeAvisos = () => pedir('avisos')
export const guardarAviso = cuerpo => pedir('avisos', { metodo: 'POST', cuerpo })
export const probarAviso = () => pedir('avisos', { metodo: 'POST', cuerpo: { probar: true } })
export const borrarAviso = sub => pedir('avisos', { metodo: 'DELETE', cuerpo: { sub } })
