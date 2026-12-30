import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { llamar } from './ayuda.js'
import auth from '../../api/auth.js'
import avisos from '../../api/avisos.js'
import data from '../../api/data.js'
import grupos from '../../api/grupos.js'
import publicado from '../../api/publicado.js'
import { usarEnvio } from '../../server/push.js'
import { preparar } from '../../src/utils/publicados.js'

Object.assign(process.env, { VAPID_PUBLICA: 'p', VAPID_PRIVADA: 'q', CRON_SECRET: 'cron', ADMIN_USUARIOS: 'jefe' })
// Jornada 1: Atlante vs Querétaro, 8 de enero de 2027 a las 19:00 del centro
const INICIO = Date.parse('2027-01-09T01:00:00Z'), T = 't-clausura-2027', P = '1-mazatlan-queretaro', MIN = 60e3
mock.timers.enable({ apis: ['Date'], now: INICIO - 10 * 60 * MIN })
let envios = []
usarEnvio(async (uid, m) => { envios.push({ uid, ...m }); return 1 })
const tomar = () => { const e = envios; envios = []; return e }

const sub = n => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: 'a', auth: 'b' } })
async function alta(username, prefs) {
  const c = (await llamar(auth, { ip: username, body: { action: 'register', username, name: username, password: 'secreta123' } })).json
  await llamar(data, { token: c.token, query: { v: '2' }, body: { rev: 0, datos: preparar({ torneos: [] }) } })
  if (prefs) await llamar(avisos, { token: c.token, body: { sub: sub(username), tz: 'America/Mexico_City', ...prefs } })
  return c
}
const g = async (c, action, d = {}) => (await llamar(grupos, { token: c.token, body: { action, ...d } })).json
const cron = async tipo => { await llamar(avisos, { method: 'GET', query: { tipo }, headers: { authorization: 'Bearer cron' } }); return tomar() }

test('avisos de equipo, quiniela y grupos, cada uno según lo que eligió la persona', async () => {
  const a = await alta('a1', { equipo: 'queretaro' })
  const b = await alta('b1', { equipo: 'queretaro', pref: { equipo: false, quiniela: false, grupos: false } })
  const c = await alta('c1') // sin avisos
  const { id } = await g(a, 'crear', { nombre: 'Casa', torneo: T })
  const { codigo } = await g(a, 'ver', { id })
  await g(b, 'unirse', { id, codigo }); await g(b, 'unirse', { id, codigo }) // repetir no vuelve a avisar
  await g(c, 'unirse', { id, codigo })
  assert.deepEqual(tomar().map(m => [m.uid === a.user.id, m.texto]), [[true, 'b1 entró al grupo.'], [true, 'c1 entró al grupo.']])

  await g(c, 'comentar', { id, partido: P, mensaje: 'Hola a todos' })
  assert.deepEqual(tomar().map(m => [m.uid, m.titulo, m.texto, m.url]), [[a.user.id, 'Casa: Atlante vs Querétaro', 'c1: Hola a todos', `/#/grupos/${id}.1`]])
  await g(a, 'comentar', { id, partido: P, mensaje: 'yo' })
  assert.deepEqual(tomar(), []) // ni a quien escribe ni a quien no quiere

  // En la mañana: su equipo y lo que falta por pronosticar. Una segunda llamada no repite
  let m = await cron()
  assert.deepEqual(m.map(x => [x.uid === a.user.id, x.titulo]), [[true, 'Hoy juega Querétaro'], [true, 'Hoy hay partidos por pronosticar']])
  assert.match(m[0].texto, /Atlante vs Querétaro, 7:00/); assert.match(m[1].texto, /faltan 3 partidos/)
  assert.deepEqual(await cron(), [])

  // Cerca del partido: solo una vez, aunque se revise cada 15 minutos
  assert.deepEqual(await cron('pronto'), [])
  mock.timers.setTime(INICIO - 60 * MIN)
  m = await cron('pronto')
  assert.deepEqual(m.map(x => [x.titulo, x.texto.replace(/,.*/, '')]), [['Querétaro juega en un rato', 'Atlante vs Querétaro'], ['Tu pronóstico está por cerrar', 'Te falta Atlante vs Querétaro.']])
  mock.timers.setTime(INICIO - 45 * MIN)
  assert.deepEqual(await cron('pronto'), [])
  await g(a, 'pronosticar', { torneo: T, pr: { [P]: { l: 1, v: 0, t: 1 } } })
  mock.timers.setTime(INICIO + MIN)
  assert.deepEqual(await cron('pronto'), []) // ya empezó

  // Resultado oficial: marcador final y puntos
  const jefe = await alta('jefe')
  const { torneos: [t] } = preparar({ torneos: [] })
  const publicar = () => llamar(publicado, { token: jefe.token, body: { torneo: t, conResultados: true } })
  await publicar()
  Object.assign(t.jornadas[0].partidos[0], { jugado: true, golesLocal: 1, golesVisitante: 0 })
  mock.timers.setTime(INICIO + 200 * MIN)
  await publicar()
  assert.deepEqual(tomar().map(x => [x.uid === a.user.id, x.titulo]), [[true, 'Resultado final'], [true, 'Sumaste 3 puntos en la quiniela']])
  await publicar()
  assert.deepEqual(tomar(), [])
})

test('avisos: se conservan las preferencias, la prueba tiene límite y sin la clave no se envía nada', async () => {
  const a = await alta('a2', { equipo: '' })
  for (let i = 0; i < 5; i++) assert.ok((await llamar(avisos, { token: a.token, body: { probar: true } })).json.ok)
  assert.equal((await llamar(avisos, { token: a.token, body: { probar: true } })).estado, 429)
  assert.equal(tomar().length, 5)
  const sin = await alta('s2')
  assert.match((await llamar(avisos, { token: sin.token, body: { probar: true } })).json.error, /No se pudo enviar/)
  assert.deepEqual((await llamar(avisos, { method: 'GET', query: { tipo: 'pronto' }, headers: { authorization: 'Bearer otra' } })).json, { clave: 'p' })
  assert.deepEqual(tomar(), [])
})

test('una falla al avisar no impide comentar', async () => {
  const [a, b] = [await alta('a3', { equipo: '' }), await alta('b3')]
  const { id } = await g(a, 'crear', { nombre: 'X', torneo: T })
  await g(b, 'unirse', { id, codigo: (await g(a, 'ver', { id })).codigo })
  usarEnvio(async () => { throw new Error('servicio caído') })
  assert.equal((await g(b, 'comentar', { id, partido: '2-necaxa-tigres', mensaje: 'hola' })).comentarios.length, 1)
})

test('manifiesto: los iconos y capturas existen y miden lo que dicen', () => {
  const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  for (const i of [...m.icons, ...m.screenshots]) {
    const b = readFileSync(`public${i.src}`)
    assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes, i.src)
  }
})
