import { randomUUID } from 'crypto'
import { claveCorrecta, crearToken, firmar, firmaValida, hashClave, valorDe, verificarToken } from '../server/cripto.js'
import { leer, modificar } from '../server/almacen.js'
import { Aviso, esAdmin, ruta, sitio, USUARIOS } from '../server/comun.js'
import { anotar, ipDe, olvidar, revisar } from '../server/intentos.js'
import { enviarCorreo, hayCorreo } from '../server/correo.js'

const MINIMO = 8
const texto = (v, max) => String(v ?? '').trim().slice(0, max)
const mismo = (a, b) => a.toLowerCase() === b.toLowerCase()
const publico = u => ({ id: u.id, username: u.username, name: u.name, avatar: u.avatar || null, email: u.email || '', esAdmin: esAdmin(u) })
const cuentas = async () => (await leer(USUARIOS))?.datos || []

function validarClave(p) {
  if (typeof p !== 'string' || p.length < MINIMO) throw new Aviso(`La contraseña debe tener mínimo ${MINIMO} caracteres.`)
  if (p.length > 200) throw new Aviso('La contraseña es demasiado larga.')
}
function validarCorreo(v) {
  const c = texto(v, 200)
  if (c && !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(c)) throw new Aviso('Ese correo no parece válido.')
  return c
}

const acciones = {
  async register({ username, name, password, email }, req) {
    const ip = `alta|${ipDe(req)}`
    await revisar(ip, 10)
    const u = texto(username, 40), n = texto(name, 80)
    if (!n || !u || !password) throw new Aviso('Escribe tu nombre, un usuario y una contraseña.')
    validarClave(password)
    const nuevo = { id: `u${randomUUID()}`, username: u, name: n, email: validarCorreo(email), passwordHash: await hashClave(password), avatar: null }
    // Si la lista no se puede leer, modificar() lanza error y no se escribe nada
    await modificar(USUARIOS, [], lista => {
      if (!Array.isArray(lista)) throw new Error('La lista de usuarios no tiene el formato esperado.')
      if (lista.some(x => mismo(x.username, u))) throw new Aviso('El nombre de usuario ya está en uso.')
      return [...lista, nuevo]
    })
    await anotar(ip, 10)
    return { user: publico(nuevo), token: crearToken(nuevo.id) }
  },

  async login({ username, password }, req) {
    const u = texto(username, 40), ip = ipDe(req)
    const porCuenta = `login|${ip}|${u.toLowerCase()}`, porIp = `login|${ip}`
    await Promise.all([revisar(porCuenta, 5), revisar(porIp, 30)])
    const user = (await cuentas()).find(x => mismo(x.username, u))
    if (!user || !await claveCorrecta(String(password ?? ''), user.passwordHash)) {
      await Promise.all([anotar(porCuenta, 5), anotar(porIp, 30)])
      throw new Aviso('Usuario o contraseña incorrectos.')
    }
    await olvidar(porCuenta)
    if (!user.passwordHash.includes(':')) {
      const passwordHash = await hashClave(password)
      await modificar(USUARIOS, [], l => l.map(x => (x.id === user.id ? { ...x, passwordHash } : x)))
    }
    return { user: publico(user), token: crearToken(user.id) }
  },

  async verify({ token }) {
    const uid = verificarToken(token)
    const user = uid && (await cuentas()).find(u => u.id === uid)
    if (!user) throw new Aviso('Tu sesión terminó. Vuelve a entrar.', 401)
    return { user: publico(user) }
  },

  async update({ token, updates = {} }) {
    const uid = verificarToken(token)
    if (!uid) throw new Aviso('Tu sesión terminó. Vuelve a entrar.', 401)
    const cambios = {}
    if (updates.username !== undefined) {
      cambios.username = texto(updates.username, 40)
      if (!cambios.username) throw new Aviso('El nombre de usuario no puede estar vacío.')
    }
    if (updates.name) cambios.name = texto(updates.name, 80)
    if (updates.email !== undefined) cambios.email = validarCorreo(updates.email)
    if (updates.password) { validarClave(updates.password); cambios.passwordHash = await hashClave(updates.password) }
    if ('avatar' in updates) {
      if (updates.avatar && !/^data:image\/(png|jpe?g|webp|gif);base64,/.test(updates.avatar)) throw new Aviso('Esa foto no tiene un formato válido.')
      if (updates.avatar?.length > 700_000) throw new Aviso('La foto es demasiado grande. Usa una de menos de 500 KB.')
      cambios.avatar = updates.avatar || null
    }
    let user
    await modificar(USUARIOS, [], lista => {
      if (!lista.some(u => u.id === uid)) throw new Aviso('Usuario no encontrado.')
      if (cambios.username && lista.some(u => u.id !== uid && mismo(u.username, cambios.username))) throw new Aviso('El nombre de usuario ya está en uso.')
      return lista.map(u => (u.id === uid ? (user = { ...u, ...cambios }) : u))
    })
    return { user: publico(user) }
  },

  /** Envía el enlace. La respuesta es igual exista o no la cuenta, para no revelar quién está registrado. */
  async recuperar({ username }, req) {
    if (!hayCorreo()) throw new Aviso('La recuperación por correo todavía no está activada en este sitio.')
    const quien = texto(username, 200)
    const limite = `recuperar|${ipDe(req)}`
    await revisar(limite, 5)
    await anotar(limite, 5)
    const user = quien && (await cuentas()).find(u => u.email && (mismo(u.username, quien) || mismo(u.email, quien)))
    if (user) {
      await revisar(`recuperar-cuenta|${user.id}`, 3).then(async () => {
        await anotar(`recuperar-cuenta|${user.id}`, 3)
        // Al firmarse con la contraseña actual, el enlace deja de servir en cuanto se cambia
        const enlace = firmar('clave', `${user.id}:${Date.now()}`, user.passwordHash)
        await enviarCorreo(user.email, 'Cambia tu contraseña', `Hola, ${user.name}:\n\nAbre este enlace para elegir una contraseña nueva. Vence en una hora y solo sirve una vez.\n\n${sitio()}/#/restablecer/${enlace}\n\nTu usuario es ${user.username}. Si no lo pediste, ignora este correo.`)
      }).catch(e => console.error('[recuperar]', e.message))
    }
    return { ok: true }
  },

  async restablecer({ enlace, password }, req) {
    const limite = `restablecer|${ipDe(req)}`
    await revisar(limite, 10)
    const [uid, ts] = valorDe(enlace).split(':')
    const user = (await cuentas()).find(u => u.id === uid)
    if (!user || !firmaValida('clave', enlace, user.passwordHash) || Date.now() - Number(ts) > 3600e3) {
      await anotar(limite, 10)
      throw new Aviso('El enlace venció o ya se usó. Pide uno nuevo.')
    }
    validarClave(password)
    const passwordHash = await hashClave(password)
    await modificar(USUARIOS, [], l => l.map(u => {
      if (u.id !== uid) return u
      if (u.passwordHash !== user.passwordHash) throw new Aviso('El enlace venció o ya se usó. Pide uno nuevo.')
      return { ...u, passwordHash }
    }))
    return { user: publico(user), token: crearToken(uid) }
  },
}

export default ruta({ POST: 1 }, async (req, res) => {
  const { action, ...datos } = req.body || {}
  if (!Object.hasOwn(acciones, action)) return res.status(400).json({ error: 'Acción no reconocida.' })
  return res.json(await acciones[action](datos, req))
})
