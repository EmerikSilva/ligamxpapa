import { randomBytes } from 'crypto'
import { borrar, leer, listar, modificar } from '../server/almacen.js'
import { Aviso, claveComentarios, claveDatos, claveGrupo, claveJuego, ruta, sesion, USUARIOS } from '../server/comun.js'
import { avisar } from '../server/push.js'
import { getTeamById } from '../src/data/teams.js'
import { iguales } from '../server/cripto.js'
import { mismoTorneo, oficiales, torneoOficial } from '../server/torneos.js'
import { cerrado, conResultadosDe, MAX_COMENTARIO, REACCIONES, tablaQuiniela, unirPronosticos, vistaPartido } from '../src/utils/quiniela.js'

/*
 * Grupos privados: quiniela y comentarios.
 *  - El servidor decide con su propio reloj qué partidos siguen abiertos.
 *  - Los pronósticos de cada persona son uno solo por torneo y valen en todos sus grupos.
 *  - Los resultados son los que publica el administrador; si faltan, los que captura quien creó el grupo.
 */
const MAX_GRUPOS = 10, MAX_MIEMBROS = 30, MAX_POR_JORNADA = 400, POR_MINUTO = 6
const texto = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const porFecha = (a, b) => `${a.fecha || '9999'}${a.hora || ''}`.localeCompare(`${b.fecha || '9999'}${b.hora || ''}`)
const azar = n => randomBytes(n).toString('hex')
const JUEGO = { grupos: [], pr: {} }

const leerGrupo = async id => (/^[a-f0-9]{12}$/.test(id || '') ? (await leer(claveGrupo(id)))?.datos : null)
const noExiste = () => new Aviso('Ese grupo ya no existe o no perteneces a él.', 404)
async function grupoDe(id, uid) {
  const g = await leerGrupo(id)
  if (!g?.miembros.includes(uid)) throw noExiste()
  return g
}
async function grupoMio(id, uid) {
  const g = await grupoDe(id, uid)
  if (g.creador !== uid) throw new Aviso('Solo quien creó el grupo puede hacer eso.', 403)
  return g
}
const nombres = async () => new Map(((await leer(USUARIOS))?.datos || []).map(u => [u.id, u.name]))
const cambiarGrupo = (id, fn) => modificar(claveGrupo(id), null, g => { if (!g) throw noExiste(); return fn(g) })
const olvidarGrupo = (uid, id) => modificar(claveJuego(uid), JUEGO, j => (j.grupos.includes(id) ? { ...j, grupos: j.grupos.filter(x => x !== id) } : undefined))
async function borrarTodo(id) {
  await borrar(claveGrupo(id))
  await Promise.all((await listar(`liga-mx/comentarios/${id}/`)).map(borrar))
}
async function invitado(id, codigo) {
  const g = await leerGrupo(id)
  if (!g || !iguales(g.codigo, codigo || '')) throw new Aviso('Esta invitación ya no es válida. Pide un enlace nuevo.')
  return g
}
function jornadaValida(n) {
  if (!Number.isInteger(n) || n < 1 || n > 99) throw new Aviso('Esa jornada no existe.', 400)
  return n
}
/** Cambia los comentarios de una jornada. */
const cambiarComentarios = (g, jornada, fn) => modificar(claveComentarios(g.id, jornadaValida(jornada)), { lista: [] }, d => ({ lista: fn(d.lista) }))
const comentariosVisibles = (lista, quienes) => (lista || []).map(c => ({ ...c, nombre: quienes.get(c.uid) || 'Cuenta eliminada' }))

const acciones = {
  async lista(_, uid) {
    const [juego, torneos] = await Promise.all([leer(claveJuego(uid)), oficiales()])
    const grupos = (await Promise.all((juego?.datos.grupos || []).map(leerGrupo))).filter(g => g?.miembros.includes(uid))
    return {
      grupos: grupos.map(g => ({ id: g.id, nombre: g.nombre, torneo: g.torneo, torneoNombre: torneos.find(t => t.id === g.torneo)?.nombre || '', miembros: g.miembros.length, mio: g.creador === uid })),
      torneos: torneos.map(({ id, nombre }) => ({ id, nombre })),
    }
  },

  async crear({ nombre, torneo }, uid) {
    const n = texto(nombre, 40)
    if (!n) throw new Aviso('Escribe un nombre para el grupo.')
    if (!await torneoOficial(torneo)) throw new Aviso('Ese torneo no está disponible para grupos.')
    const g = { id: azar(6), codigo: azar(12), nombre: n, torneo, creador: uid, miembros: [uid], creado: Date.now() }
    await modificar(claveJuego(uid), JUEGO, j => {
      if (j.grupos.length >= MAX_GRUPOS) throw new Aviso(`Puedes estar en ${MAX_GRUPOS} grupos como máximo.`)
      return { ...j, grupos: [...j.grupos, g.id] }
    })
    await modificar(claveGrupo(g.id), null, () => g)
    return { id: g.id }
  },

  async invitacion({ id, codigo }, uid) {
    const g = await invitado(id, codigo)
    const [quienes, t] = await Promise.all([nombres(), torneoOficial(g.torneo)])
    return { nombre: g.nombre, creador: quienes.get(g.creador) || '', miembros: g.miembros.length, torneoNombre: t?.nombre || '', dentro: g.miembros.includes(uid) }
  },

  async unirse({ id, codigo }, uid) {
    await invitado(id, codigo)
    await modificar(claveJuego(uid), JUEGO, j => {
      if (j.grupos.includes(id)) return undefined
      if (j.grupos.length >= MAX_GRUPOS) throw new Aviso(`Puedes estar en ${MAX_GRUPOS} grupos como máximo.`)
      return { ...j, grupos: [...j.grupos, id] }
    })
    let nuevo = false
    try {
      await cambiarGrupo(id, g => {
        nuevo = false
        if (!iguales(g.codigo, codigo)) throw new Aviso('Esta invitación ya no es válida. Pide un enlace nuevo.')
        if (g.miembros.includes(uid)) return undefined
        if (g.miembros.length >= MAX_MIEMBROS) throw new Aviso(`El grupo ya está completo (${MAX_MIEMBROS} personas).`)
        nuevo = true
        return { ...g, miembros: [...g.miembros, uid] }
      })
    } catch (e) { await olvidarGrupo(uid, id); throw e }
    const g = await leerGrupo(id)
    if (nuevo && g) await avisar([g.creador], 'grupos', { titulo: g.nombre, texto: `${(await nombres()).get(uid) || 'Alguien'} entró al grupo.`, url: `/#/grupos/${id}`, id: `entra-${id}-${uid}` })
    return { id }
  },

  async ver({ id, jornada }, uid) {
    const g = await grupoDe(id, uid)
    const [t, quienes, datosCreador, ...juegos] = await Promise.all([torneoOficial(g.torneo), nombres(), leer(claveDatos(g.creador)), ...g.miembros.map(m => leer(claveJuego(m)))])
    const jugadores = g.miembros.map((m, i) => ({ uid: m, nombre: quienes.get(m) || 'Cuenta eliminada', pr: juegos[i]?.datos.pr?.[g.torneo] }))
    const partidos = conResultadosDe(t?.partidos || new Map(), mismoTorneo(datosCreador?.datos, g.torneo))
    const todos = [...partidos.values()]
    const jornadas = [...new Set(todos.map(p => p.numero))].sort((a, b) => a - b)
    const numero = jornadas.includes(jornada) ? jornada : todos.filter(p => !cerrado(p)).sort(porFecha)[0]?.numero ?? jornadas.at(-1) ?? null
    const comentarios = numero && (await leer(claveComentarios(id, numero)))?.datos.lista
    return {
      id, nombre: g.nombre, codigo: g.codigo, torneo: g.torneo, torneoNombre: t?.nombre || '', creador: g.creador, creadorNombre: quienes.get(g.creador) || '',
      jornadas, jornada: numero, tabla: tablaQuiniela(partidos, jugadores, numero),
      partidos: todos.filter(p => p.numero === numero).sort(porFecha).map(p => vistaPartido(p, jugadores, uid)),
      comentarios: comentariosVisibles(comentarios, quienes),
    }
  },

  async pronosticar({ torneo, pr }, uid) {
    if (!pr || typeof pr !== 'object' || Object.keys(pr).length > 400) throw new Aviso('Pronósticos inválidos.', 400)
    const t = await torneoOficial(torneo)
    if (!t) return { cerrados: 0 }
    let cerrados = 0
    await modificar(claveJuego(uid), JUEGO, j => {
      const r = unirPronosticos(j.pr?.[torneo], pr, t.partidos)
      cerrados = r.cerrados
      return r.cambios ? { ...j, pr: { ...j.pr, [torneo]: r.pronosticos } } : undefined
    })
    return { cerrados }
  },

  async comentar({ id, partido, mensaje }, uid) {
    const g = await grupoDe(id, uid)
    const m = texto(mensaje, MAX_COMENTARIO)
    if (!m) throw new Aviso('Escribe un comentario.')
    const p = (await torneoOficial(g.torneo))?.partidos.get(String(partido))
    if (!p) throw new Aviso('Ese partido ya no está en el calendario.', 400)
    const r = await cambiarComentarios(g, p.numero, l => {
      if (l.filter(c => c.uid === uid && Date.now() - c.ts < 60e3).length >= POR_MINUTO) throw new Aviso('Vas muy rápido. Espera un minuto para comentar de nuevo.')
      if (l.length >= MAX_POR_JORNADA) throw new Aviso('Esta jornada ya llegó al máximo de comentarios.')
      return [...l, { id: azar(6), partido: p.clave, uid, texto: m, ts: Date.now(), reacciones: {} }]
    })
    const quienes = await nombres(), equipo = x => getTeamById(x)?.name || x
    // Mismo id por partido: varios comentarios seguidos ocupan un solo aviso
    await avisar(g.miembros.filter(x => x !== uid), 'grupos', {
      titulo: `${g.nombre}: ${equipo(p.localId)} vs ${equipo(p.visitanteId)}`, texto: `${quienes.get(uid) || 'Alguien'}: ${m.length > 120 ? `${m.slice(0, 119)}…` : m}`,
      url: `/#/grupos/${id}.${p.numero}`, id: `com-${id}-${p.clave}`,
    })
    return { comentarios: comentariosVisibles(r.lista, quienes) }
  },

  async reaccionar({ id, jornada, comentario, reaccion }, uid) {
    if (!REACCIONES.includes(reaccion)) throw new Aviso('Esa reacción no existe.', 400)
    const g = await grupoDe(id, uid)
    const r = await cambiarComentarios(g, jornada, l => l.map(c => {
      if (c.id !== comentario) return c
      const antes = c.reacciones[reaccion] || []
      const ahora = antes.includes(uid) ? antes.filter(x => x !== uid) : [...antes, uid]
      const { [reaccion]: _, ...resto } = c.reacciones
      return { ...c, reacciones: ahora.length ? { ...resto, [reaccion]: ahora } : resto }
    }))
    return { comentarios: comentariosVisibles(r.lista, await nombres()) }
  },

  /** Lo borra quien lo escribió o quien creó el grupo. */
  async borrarcomentario({ id, jornada, comentario }, uid) {
    const g = await grupoDe(id, uid)
    const r = await cambiarComentarios(g, jornada, l => l.filter(c => c.id !== comentario || (c.uid !== uid && g.creador !== uid)))
    return { comentarios: comentariosVisibles(r.lista, await nombres()) }
  },

  async salir({ id }, uid) {
    await grupoDe(id, uid)
    const g = await cambiarGrupo(id, x => {
      const miembros = x.miembros.filter(m => m !== uid)
      // Si se va quien lo creó, queda a cargo quien lleva más tiempo
      return { ...x, miembros, creador: x.creador === uid ? miembros[0] || null : x.creador }
    })
    await olvidarGrupo(uid, id)
    if (!g.miembros.length) await borrarTodo(id)
    return { ok: true }
  },

  /** Al quitar a alguien cambia el enlace, para que no vuelva a entrar con el mismo. */
  async quitar({ id, persona }, uid) {
    const g = await grupoMio(id, uid)
    if (persona === uid) throw new Aviso('Para irte usa "Salir del grupo".')
    if (!g.miembros.includes(persona)) throw new Aviso('Esa persona ya no está en el grupo.')
    await cambiarGrupo(id, x => ({ ...x, codigo: azar(12), miembros: x.miembros.filter(m => m !== persona) }))
    await olvidarGrupo(persona, id)
    return { ok: true }
  },

  async renovar({ id }, uid) {
    await grupoMio(id, uid)
    await cambiarGrupo(id, x => ({ ...x, codigo: azar(12) }))
    return { ok: true }
  },

  async eliminar({ id }, uid) {
    const g = await grupoMio(id, uid)
    await borrarTodo(id)
    await Promise.all(g.miembros.map(m => olvidarGrupo(m, id)))
    return { ok: true }
  },
}

export default ruta({ POST: 1 }, async (req, res) => {
  const uid = sesion(req)
  const { action, ...datos } = req.body || {}
  if (!Object.hasOwn(acciones, action)) throw new Aviso('Acción no reconocida.', 400)
  return res.json(await acciones[action](datos, uid))
})
