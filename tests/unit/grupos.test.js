import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { llamar } from './ayuda.js'
import auth from '../../api/auth.js'
import data from '../../api/data.js'
import grupos from '../../api/grupos.js'
import publicado from '../../api/publicado.js'
import { listar } from '../../server/almacen.js'
import { preparar } from '../../src/utils/publicados.js'
import { claveDe, paraEnviar, tablaQuiniela } from '../../src/utils/quiniela.js'
import { contraste } from '../../src/utils/color.js'
import { colorSiglas } from '../../src/utils/tarjeta.js'
import { LIGA_MX_TEAMS } from '../../src/data/teams.js'
import { caraACara } from '../../src/utils/caraacara.js'

// Jornada 1: Atlante vs Querétaro, 8 de enero de 2027 a las 19:00 del centro (01:00 UTC del 9)
const INICIO = Date.parse('2027-01-09T01:00:00Z'), T = 't-clausura-2027', P = '1-mazatlan-queretaro'
mock.timers.enable({ apis: ['Date'], now: INICIO - 3600e3 })
const reloj = ms => mock.timers.setTime(INICIO + ms)

const alta = async username => (await llamar(auth, { ip: username, body: { action: 'register', username, name: username, password: 'secreta123' } })).json
const g = async (c, action, datos = {}) => (await llamar(grupos, { token: c.token, body: { action, ...datos } })).json
const conResultado = (l, v) => {
  const d = preparar({ torneos: [] })
  Object.assign(d.torneos[0].jornadas[0].partidos[0], { jugado: true, golesLocal: l, golesVisitante: v })
  return d
}
async function armar(...nombres) {
  const cs = await Promise.all(nombres.map(alta))
  const { id } = await g(cs[0], 'crear', { nombre: ' La   familia ', torneo: T })
  const { codigo } = await g(cs[0], 'ver', { id })
  for (const c of cs.slice(1)) await g(c, 'unirse', { id, codigo })
  return { cs, id, codigo }
}

test('quiniela: se cierra con el reloj del servidor, oculta lo ajeno hasta entonces y reparte puntos', async () => {
  reloj(-3600e3)
  const { cs: [a, b], id } = await armar('qa', 'qb')
  const manda = (c, l, v, t = 5) => g(c, 'pronosticar', { torneo: T, pr: { [P]: { l, v, t } } })
  await manda(a, 2, 1); await manda(b, 0, 0)
  await manda(b, 1, 0, 9); await manda(b, 7, 7, 3) // una versión vieja que llega tarde no pisa la nueva
  let v = await g(a, 'ver', { id })
  assert.equal(v.nombre, 'La familia'); assert.equal(v.jornada, 1); assert.equal(v.jornadas.length, 17)
  let p = v.partidos.find(x => x.clave === P)
  assert.deepEqual([p.abierto, p.van, p.pronosticos.map(x => [x.uid, x.l, x.v])], [true, 2, [[a.user.id, 2, 1]]])
  assert.ok(!JSON.stringify(p).includes(b.user.id))

  // Un resultado capturado antes de tiempo no cierra el partido ni da puntos
  await llamar(data, { token: a.token, query: { v: '2' }, body: { rev: 0, datos: conResultado(2, 1) } })
  v = await g(b, 'ver', { id, jornada: 1 })
  assert.equal(v.partidos[0].jugado, false); assert.equal(v.tabla[0].puntos, 0)

  reloj(1000)
  assert.equal((await manda(b, 2, 1, 99e12)).cerrados, 1)
  v = await g(b, 'ver', { id, jornada: 1 })
  p = v.partidos.find(x => x.clave === P)
  assert.equal(p.abierto, false)
  assert.deepEqual(p.pronosticos.map(x => [x.l, x.v, x.puntos]), [[2, 1, 3], [1, 0, 1]])
  assert.deepEqual(v.tabla.map(f => [f.nombre, f.puntos, f.exactos, f.jornada]), [['qa', 3, 1, 3], ['qb', 1, 0, 1]])
})

test('quiniela: el resultado oficial manda sobre el de quien creó el grupo', async () => {
  reloj(1000)
  process.env.ADMIN_USUARIOS = 'jefe'
  const jefe = await alta('jefe')
  reloj(-3600e3)
  const { cs: [a], id } = await armar('oa')
  await g(a, 'pronosticar', { torneo: T, pr: { [P]: { l: 3, v: 3, t: 1 } } })
  reloj(1000)
  await llamar(data, { token: a.token, query: { v: '2' }, body: { rev: 0, datos: conResultado(3, 3) } })
  assert.equal((await g(a, 'ver', { id })).tabla[0].puntos, 3)
  await llamar(publicado, { token: jefe.token, body: { torneo: conResultado(0, 1).torneos[0], conResultados: true } })
  assert.equal((await g(a, 'ver', { id })).tabla[0].puntos, 0)
  await llamar(publicado, { token: jefe.token, method: 'DELETE', body: { id: T } })
  delete process.env.ADMIN_USUARIOS
})

test('pronósticos: borrar, datos inválidos y partidos que no existen', async () => {
  reloj(-3600e3)
  const { cs: [a], id } = await armar('va')
  const mio = async () => (await g(a, 'ver', { id })).partidos.find(x => x.clave === P).pronosticos
  await g(a, 'pronosticar', { torneo: T, pr: { [P]: { l: 1, v: 1, t: 1 }, '1-x-y': { l: 1, v: 1, t: 1 }, __proto__: { l: 1 } } })
  assert.equal((await mio()).length, 1)
  for (const malo of [{ l: -1, v: 0 }, { l: 1.5, v: 0 }, { l: '3', v: 0 }, { l: 1e9, v: 0 }, { l: 2 }]) await g(a, 'pronosticar', { torneo: T, pr: { [P]: { ...malo, t: 5 } } })
  assert.deepEqual((await mio()).map(x => [x.l, x.v]), [[1, 1]])
  await g(a, 'pronosticar', { torneo: T, pr: { [P]: { t: 6 } } })
  assert.deepEqual(await mio(), [])
  assert.match((await g(a, 'pronosticar', { torneo: T, pr: null })).error, /inválidos/)
})

test('grupos: quien no pertenece no ve nada ni puede participar', async () => {
  const { cs: [a], id, codigo } = await armar('pa')
  const x = await alta('px')
  for (const [accion, d] of [['ver', {}], ['comentar', { partido: P, mensaje: 'hola' }], ['reaccionar', { jornada: 1, comentario: 'x', reaccion: '👍' }], ['salir', {}], ['eliminar', {}], ['renovar', {}], ['quitar', { persona: a.user.id }], ['borrarcomentario', { jornada: 1, comentario: 'x' }]]) {
    assert.match((await g(x, accion, { id, ...d })).error, /ya no existe/, accion)
  }
  assert.match((await g(x, 'unirse', { id, codigo: codigo.replace(/^./, c => (c === 'a' ? 'b' : 'a')) })).error, /ya no es válida/)
  assert.match((await g(x, 'invitacion', { id: '../users', codigo })).error, /ya no es válida/)
  assert.equal((await llamar(grupos, { body: { action: 'lista' } })).estado, 401)
  assert.equal((await llamar(grupos, { token: x.token, body: { action: 'constructor' } })).estado, 400)
  assert.deepEqual((await g(x, 'lista')).grupos, [])
  assert.deepEqual([(await g(x, 'invitacion', { id, codigo })).miembros, (await g(x, 'invitacion', { id, codigo })).creador], [1, 'pa'])
})

test('grupos: quitar cambia el enlace, salir pasa el cargo y eliminar borra todo', async () => {
  const { cs: [a, b, c], id, codigo } = await armar('ga', 'gb', 'gc')
  assert.match((await g(b, 'quitar', { id, persona: c.user.id })).error, /Solo quien creó/)
  await g(a, 'quitar', { id, persona: c.user.id })
  assert.match((await g(c, 'ver', { id })).error, /ya no existe/)
  assert.match((await g(c, 'unirse', { id, codigo })).error, /ya no es válida/)
  assert.deepEqual((await g(c, 'lista')).grupos, [])
  await g(b, 'comentar', { id, partido: P, mensaje: 'hola' })
  await g(a, 'salir', { id })
  assert.equal((await g(b, 'ver', { id })).creador, b.user.id)
  await g(b, 'eliminar', { id })
  assert.deepEqual((await g(b, 'lista')).grupos, [])
  assert.deepEqual((await listar('liga-mx/')).filter(k => k.includes(id)), [])
})

test('grupos: varias personas entran al mismo tiempo', async () => {
  const { cs: [a], id, codigo } = await armar('sa')
  const otros = await Promise.all(['s1', 's2', 's3', 's4'].map(alta))
  await Promise.all(otros.map(o => g(o, 'unirse', { id, codigo })))
  assert.equal((await g(a, 'ver', { id })).tabla.length, 5)
})

test('comentarios: límites, reacciones y quién puede borrar', async () => {
  const { cs: [a, b, c], id } = await armar('ca', 'cb', 'cc')
  assert.match((await g(b, 'comentar', { id, partido: P, mensaje: '   ' })).error, /Escribe/)
  assert.match((await g(b, 'comentar', { id, partido: 'no-existe', mensaje: 'x' })).error, /calendario/)
  let l = (await g(b, 'comentar', { id, partido: P, mensaje: 'x'.repeat(500) })).comentarios
  assert.equal(l[0].texto.length, 280); assert.equal(l[0].nombre, 'cb')
  const d = { id, jornada: 1, comentario: l[0].id }
  await g(a, 'reaccionar', { ...d, reaccion: '🔥' })
  assert.deepEqual((await g(b, 'reaccionar', { ...d, reaccion: '🔥' })).comentarios[0].reacciones, { '🔥': [a.user.id, b.user.id] })
  await g(a, 'reaccionar', { ...d, reaccion: '🔥' })
  assert.deepEqual((await g(b, 'reaccionar', { ...d, reaccion: '🔥' })).comentarios[0].reacciones, {})
  assert.match((await g(a, 'reaccionar', { ...d, reaccion: 'constructor' })).error, /no existe/)
  assert.equal((await g(c, 'borrarcomentario', d)).comentarios.length, 1)
  assert.equal((await g(a, 'borrarcomentario', d)).comentarios.length, 0)
  for (let i = 0; i < 6; i++) await g(b, 'comentar', { id, partido: P, mensaje: `n${i}` })
  assert.match((await g(b, 'comentar', { id, partido: P, mensaje: 'otro' })).error, /muy rápido/)
})

test('tabla de la quiniela: los empates comparten lugar', () => {
  const ps = new Map([[P, { clave: P, numero: 1, jugado: true, golesLocal: 1, golesVisitante: 0 }]])
  const f = tablaQuiniela(ps, [{ uid: 1, nombre: 'B', pr: { [P]: { l: 2, v: 0 } } }, { uid: 2, nombre: 'A', pr: { [P]: { l: 3, v: 0 } } }, { uid: 3, nombre: 'C' }], 1)
  assert.deepEqual(f.map(x => [x.nombre, x.lugar, x.puntos]), [['A', 1, 1], ['B', 1, 1], ['C', 3, 0]])
})

test('solo se envían los pronósticos de partidos que no han empezado', () => {
  const t = preparar({ torneos: [] }).torneos[0]
  const [p1, p2] = t.jornadas[0].partidos
  t.pronosticos = { [p1.id]: { l: 1, v: 0 }, [p2.id]: { l: 2, v: 2, t: 8 } }
  assert.deepEqual(paraEnviar(t, INICIO + 1000), { [claveDe(1, p2)]: { l: 2, v: 2, t: 8 } })
})

test('las siglas de todos los equipos se leen en las imágenes', () => {
  assert.equal(LIGA_MX_TEAMS.length, 18)
  for (const t of LIGA_MX_TEAMS) assert.ok(contraste(t.color, colorSiglas(t)) >= 3, t.name)
})

test('cara a cara: junta liga, Liguilla y Concacaf sin importar quién fue local', () => {
  const p = (localId, visitanteId, golesLocal, golesVisitante, fecha) => ({ id: 1, localId, visitanteId, golesLocal, golesVisitante, fecha, jugado: golesLocal !== null })
  const torneos = [
    { id: 'a', nombre: 'A', jornadas: [{ numero: 3, partidos: [p('tigres', 'atlas', 2, 0, '2026-02-01'), p('tigres', 'leon', 5, 0, '2026-02-01')] }],
      liguilla: { cuartos: [{ id: 'q1', homeId: 'atlas', awayId: 'tigres', idaHome: 1, idaAway: 1, vueltaHome: 0, vueltaAway: 3 }], semis: [], final: { id: 'f1' } } },
    { id: 'b', nombre: 'B', jornadas: [{ numero: 5, partidos: [p('atlas', 'tigres', null, null, '2027-02-06')] }], concacaf: [{ id: 'c', local: 'tigres', visitante: 'atlas', ronda: 'Final', jugado: true, golesLocal: 0, golesVisitante: 1, fecha: '2027-05-01' }] },
  ]
  const h = caraACara(torneos, 'tigres', 'atlas')
  assert.deepEqual([h.ganaA, h.empates, h.ganaB, h.golesA, h.golesB, h.jugados.length, h.proximos.length], [1, 1, 2, 3, 5, 4, 1])
  assert.equal(h.jugados[0].torneo, 'B')
  const r = caraACara(torneos, 'atlas', 'tigres')
  assert.deepEqual([r.ganaA, r.ganaB, r.golesA], [2, 1, 5])
  assert.equal(caraACara(torneos, 'tigres', 'tigres').jugados.length, 0)
})
