import test from 'node:test'
import assert from 'node:assert/strict'
import { llamar, partido, torneo } from './ayuda.js'
import { cifrar } from '../../server/cripto.js'
import { usarDestino, leer } from '../../server/almacen.js'
import auth from '../../api/auth.js'
import data from '../../api/data.js'
import publicado from '../../api/publicado.js'
import calendario from '../../api/calendario.js'
import avisos, { partidosDelDia } from '../../api/avisos.js'
import { destinoValido } from '../../server/push.js'

const alta = async (username, mas = {}) => (await llamar(auth, { ip: username, body: { action: 'register', username, name: 'Ana', password: 'secreta123', ...mas } })).json
const entrar = (username, password, ip = 'z') => llamar(auth, { ip, body: { action: 'login', username, password } })

test('si la lista de usuarios no se puede leer, el registro se detiene y no escribe', async () => {
  let escrituras = 0
  usarDestino({ tipo: 'blob', leer: async k => { if (k.includes('users')) throw new Error('sin servicio'); return null }, escribir: async () => { escrituras++; return 1 } })
  const r = await llamar(auth, { ip: 'a', body: { action: 'register', username: 'x', name: 'X', password: 'secreta123' } })
  assert.equal(r.estado, 500); assert.ok(r.json.error); assert.equal(escrituras, 0)
  usarDestino({ tipo: 'blob', leer: async k => (k.includes('users') ? { crudo: 'datos ilegibles', version: 'e1' } : null), escribir: async () => { escrituras++; return 1 } })
  const r2 = await llamar(auth, { ip: 'a', body: { action: 'register', username: 'x', name: 'X', password: 'secreta123' } })
  assert.equal(r2.estado, 500); assert.equal(escrituras, 0)
  usarDestino(null)
})

test('sin TOKEN_SECRET la API no funciona', async () => {
  const s = process.env.TOKEN_SECRET
  delete process.env.TOKEN_SECRET
  const r = await entrar('ana', 'secreta123')
  process.env.TOKEN_SECRET = s
  assert.equal(r.estado, 503); assert.match(r.json.error, /TOKEN_SECRET/)
})

test('registros simultáneos no se pisan', async () => {
  const rs = await Promise.all(['uno', 'dos', 'tres', 'cuatro'].map(u => alta(u)))
  assert.ok(rs.every(r => r.token))
  const lista = (await leer('liga-mx/users.json')).datos
  assert.ok(['uno', 'dos', 'tres', 'cuatro'].every(u => lista.some(x => x.username === u)))
  assert.ok(!JSON.stringify(rs).includes('passwordHash'))
})

test('contraseñas de menos de 8 caracteres y usuarios repetidos se rechazan', async () => {
  await alta('rep')
  assert.match((await alta('corta', { password: '1234567' })).error, /8 caracteres/)
  assert.match((await alta('REP')).error, /ya está en uso/)
})

test('después de 5 contraseñas incorrectas se bloquea, incluso con la correcta', async () => {
  await alta('brute')
  for (let i = 0; i < 5; i++) assert.match((await entrar('brute', 'mala', 'ip9')).json.error, /incorrectos/)
  const r = await entrar('brute', 'secreta123', 'ip9')
  assert.equal(r.estado, 429)
  assert.ok((await entrar('brute', 'secreta123', 'otra-ip')).json.token)
  assert.equal((await entrar('nadie', 'x', 'ip10')).json.error, (await entrar('brute', 'x', 'ip10')).json.error)
})

test('no se puede crear una cuenta con el id de otra persona', async () => {
  const a = await alta('victima')
  const r = await llamar(auth, { ip: 'q', body: { action: 'login', username: 'intruso', password: 'abcd', bootstrap: { user: { id: a.user.id, username: 'intruso', name: 'x', passwordHash: '1oycf4' } } } })
  assert.ok(!r.json.token)
})

test('recuperar contraseña: enlace por correo, de un solo uso', async () => {
  globalThis.__correos = []
  await alta('olvido', { email: 'olvido@ejemplo.com' })
  const nada = await llamar(auth, { ip: 'r1', body: { action: 'recuperar', username: 'no-existe' } })
  const si = await llamar(auth, { ip: 'r2', body: { action: 'recuperar', username: 'olvido@ejemplo.com' } })
  assert.deepEqual(nada.json, si.json)
  assert.equal(globalThis.__correos.length, 1)
  const enlace = globalThis.__correos[0].texto.match(/restablecer\/(\S+)/)[1]
  const poner = password => llamar(auth, { ip: 'r3', body: { action: 'restablecer', enlace, password } })
  assert.match((await poner('corta')).json.error, /8 caracteres/)
  assert.ok((await poner('nueva-clave-1')).json.token)
  assert.match((await poner('otra-clave-2')).json.error, /venció/)
  assert.ok((await entrar('olvido', 'nueva-clave-1', 'r4')).json.token)
  // El enlace no sirve como sesión ni con otro usuario
  assert.equal((await llamar(data, { method: 'GET', token: enlace })).estado, 401)
})

test('datos: revisión, conflicto y versión anterior de la app', async () => {
  const { token } = await alta('datos')
  const q = { v: '2' }
  const g = await llamar(data, { method: 'GET', token, query: q })
  assert.equal(g.json.rev, 0)
  const enviar = (rev, nombre) => llamar(data, { token, query: q, body: { rev, datos: { torneos: [{ id: 'x', nombre }] } } })
  assert.equal((await enviar(0, 'A')).json.rev, 1)
  const c = await enviar(0, 'B')
  assert.equal(c.estado, 409); assert.equal(c.json.datos.torneos[0].nombre, 'A'); assert.equal(c.json.rev, 1)
  const simultaneos = await Promise.all([enviar(1, 'C'), enviar(1, 'D')])
  assert.deepEqual(simultaneos.map(r => r.estado).sort(), [200, 409])
  assert.equal((await llamar(data, { token, body: { torneos: [] } })).json.ok, true)
  assert.equal((await llamar(data, { token, query: q, body: { rev: 3, datos: { torneos: 'no' } } })).estado, 400)
  assert.equal((await llamar(data, { method: 'GET', token: 'falso' })).estado, 401)
})

test('solo el administrador publica, y llega a las demás cuentas', async () => {
  const antes = process.env.ADMIN_USUARIOS
  process.env.ADMIN_USUARIOS = 'jefe'
  const jefe = await alta('jefe'), otro = await alta('otro')
  assert.equal(jefe.user.esAdmin, true); assert.equal(otro.user.esAdmin, false)
  const t = torneo([[partido(1, 'america', 'tigres', 2, 1)]], { id: 'pub', nombre: 'Apertura 2027', pronosticos: { 1: { l: 1, v: 0 } } })
  assert.equal((await llamar(publicado, { token: otro.token, body: { torneo: t } })).estado, 403)
  assert.equal((await llamar(publicado, { token: jefe.token, body: { torneo: t, conResultados: true } })).estado, 200)
  const g = await llamar(data, { method: 'GET', token: otro.token, query: { v: '2' } })
  assert.equal(g.json.publicados[0].torneo.nombre, 'Apertura 2027'); assert.equal(g.json.publicados[0].torneo.pronosticos, undefined)
  await llamar(publicado, { method: 'DELETE', token: jefe.token, body: { id: 'pub' } })
  process.env.ADMIN_USUARIOS = antes || ''
})

test('calendario suscrito: enlace propio y datos actuales', async () => {
  const { token } = await alta('ics')
  const url = new URL((await llamar(calendario, { method: 'GET', token })).json.url)
  const c = url.searchParams.get('c')
  const r = await llamar(calendario, { method: 'GET', query: { c } })
  assert.equal(r.headers['content-type'], 'text/calendar; charset=utf-8')
  assert.equal(r.texto.match(/BEGIN:VEVENT/g).length, 179) // 153 de liga y 26 de Concacaf
  assert.equal((await llamar(calendario, { method: 'GET', query: { c: `${c}x` } })).estado, 404)
})

test('avisos: solo servicios de navegadores, y partidos del día', async () => {
  const keys = { p256dh: 'a', auth: 'b' }
  assert.ok(destinoValido({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys }))
  assert.ok(!destinoValido({ endpoint: 'https://169.254.169.254/', keys }))
  assert.ok(!destinoValido({ endpoint: 'https://fcm.googleapis.com.malo.com/', keys }))
  const t = torneo([[partido(1, 'america', 'tigres'), partido(2, 'leon', 'pumas')]])
  assert.deepEqual(partidosDelDia(t, 'tigres', '2027-01-08').map(p => p.id), [1])
  assert.equal((await llamar(avisos, { method: 'GET' })).json.clave, null)
})

test('se siguen leyendo los datos cifrados con la clave antigua y los que no tenían cifrado', async () => {
  const s = process.env.TOKEN_SECRET
  process.env.TOKEN_SECRET = 'liga-mx-tok-fallback'
  const viejo = cifrar('{"a":1}')
  process.env.TOKEN_SECRET = s
  usarDestino({ tipo: 'blob', leer: async k => ({ crudo: k === 'v' ? viejo : '{"a":2}', version: 1 }) })
  assert.equal((await leer('v')).datos.a, 1); assert.equal((await leer('w')).datos.a, 2)
  usarDestino(null)
})
