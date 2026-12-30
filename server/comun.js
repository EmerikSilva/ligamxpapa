import { FaltaConfigurar, verificarToken } from './cripto.js'
import { leer } from './almacen.js'

export const USUARIOS = 'liga-mx/users.json'
export const PUBLICADOS = 'liga-mx/publicados.json'
export const claveDatos = uid => `liga-mx/data/${uid}.json`
export const claveGrupo = id => `liga-mx/grupos/${id}.json`
export const claveJuego = uid => `liga-mx/juego/${uid}.json` // sus grupos y sus pronósticos
export const claveComentarios = (id, jornada) => `liga-mx/comentarios/${id}/${jornada}.json`
export const claveAvisos = uid => `liga-mx/avisos/${uid}.json`

/** Respuesta con un mensaje para el usuario. */
export class Aviso extends Error {
  constructor(mensaje, estado = 200) { super(mensaje); this.estado = estado }
}

/** Envuelve cada función de la API: CORS, sesión y errores en un solo lugar. */
export function ruta(metodos, fn) {
  return async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', `${Object.keys(metodos).join(', ')}, OPTIONS`)
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'OPTIONS') return res.status(200).end()
    if (!(req.method in metodos)) return res.status(405).end()
    try {
      return await fn(req, res)
    } catch (e) {
      if (e instanceof Aviso) return res.status(e.estado).json({ error: e.message })
      console.error('[api]', e)
      const mensaje = e instanceof FaltaConfigurar ? e.message : 'El servidor no pudo leer o guardar los datos. No se cambió nada; intenta de nuevo en un momento.'
      return res.status(e instanceof FaltaConfigurar ? 503 : 500).json({ error: mensaje })
    }
  }
}

export function sesion(req) {
  const uid = verificarToken((req.headers.authorization || '').replace('Bearer ', ''))
  if (!uid) throw new Aviso('Tu sesión terminó. Vuelve a entrar.', 401)
  return uid
}

export const esAdmin = usuario => (process.env.ADMIN_USUARIOS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean).includes(usuario.username.toLowerCase())

export async function sesionAdmin(req) {
  const uid = sesion(req)
  const usuario = (await leer(USUARIOS))?.datos.find(u => u.id === uid)
  if (!usuario || !esAdmin(usuario)) throw new Aviso('Esta sección es solo para administradores.', 403)
  return usuario
}

/** Dirección pública. No se toma de la petición, porque quien la envía podría falsificarla. */
export const sitio = () => process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173')
