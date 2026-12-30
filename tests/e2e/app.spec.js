import { expect, test as base } from '@playwright/test'
import { preparar } from '../../src/utils/publicados.js'

const test = base.extend({
  // Cualquier error de la página hace fallar la prueba
  page: async ({ page }, usar) => {
    const errores = []
    page.on('pageerror', e => errores.push(e.message))
    page.on('console', m => m.type() === 'error' && !/Failed to load (resource|‘https:\/\/a\.espncdn)|Failed to (load ‘https:\/\/fonts|preconnect)|ERR_|Load failed|Cannot load|due to access control checks|NetworkError/.test(m.text()) && errores.push(m.text()))
    await page.addInitScript(() => { const o = console.error; console.error = (...a) => o(...a.map(x => x?.message || x)) }) // Firefox no muestra el texto de los errores
    await page.clock.install({ time: new Date('2027-02-16T18:00:00Z') })
    await usar(page)
    expect(errores).toEqual([])
  },
})
let n = 0
const usuario = () => `u${process.pid}${Date.now() % 1e6}${n++}`
const CLAVE = 'secreta123'

async function cuenta(request, { nombre = usuario(), jugadas = 0, ajustes = {}, tema } = {}) {
  // Cada alta usa otra IP para no llegar al límite de registros
  const r = await (await request.post('/api/auth', { headers: { 'x-real-ip': nombre }, data: { action: 'register', username: nombre, name: 'Ana López', password: CLAVE } })).json()
  const datos = preparar({ torneos: [] })
  datos.torneos[0].jornadas.filter(j => j.numero <= jugadas).forEach(j => j.partidos.forEach((p, i) => Object.assign(p, {
    jugado: true, golesLocal: (j.numero * 3 + i * 2) % 4, golesVisitante: (j.numero + i * 5) % 3,
    incidencias: i === 0 ? [{ tipo: 'gol', equipo: p.localId, jugador: 'Jugador de Prueba', asistencia: 'Otro Jugador', minuto: '10' }, { tipo: 'roja', equipo: p.visitanteId, jugador: 'Expulsado' }] : [],
  })))
  const g = await request.post('/api/data?v=2', { headers: { Authorization: `Bearer ${r.token}` }, data: { rev: 0, datos: { ...datos, ajustes, tema } } })
  expect(g.ok()).toBe(true)
  return { nombre, token: r.token }
}
const leer = async (request, c) => (await (await request.get('/api/data?v=2', { headers: { Authorization: `Bearer ${c.token}` } })).json()).datos
async function entrar(page, c) {
  await page.goto('/')
  await page.locator('input[autocomplete=username]').fill(c.nombre)
  await page.locator('input[autocomplete=current-password]').fill(CLAVE)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
  await page.locator('.app').waitFor()
}
const ir = async (page, m) => { await page.evaluate(x => { location.hash = `/${x}` }, m); await page.locator(`#tab-${m.split('/')[0]}`).waitFor() }
const guardado = page => expect(page.locator('.side-guardado')).toHaveText('', { timeout: 8000 })
const partidoDe = (d, id) => d.torneos[0].jornadas.flatMap(j => j.partidos).find(p => p.id === id)
async function capturar(page, l, v) {
  await page.locator('#score-local').fill(String(l)); await page.locator('#score-visitante').fill(String(v))
}

test('registro nuevo, captura con goles, deshacer y sesión que continúa', async ({ page, request }) => {
  const nombre = usuario()
  await page.goto('/')
  await page.getByRole('button', { name: 'Crear cuenta' }).first().click()
  await page.getByPlaceholder('Juan Pérez').fill('Ana'); await page.getByPlaceholder('juan123').fill(nombre)
  await page.locator('input[autocomplete=new-password]').fill(CLAVE)
  await page.locator('.auth-submit').click()
  await page.locator('.modal-backdrop.open').waitFor() // bienvenida
  await page.keyboard.press('Escape')
  await expect(page.locator('.modal-backdrop')).toHaveCount(0)
  await ir(page, 'jornadas/1')
  await page.locator('.jornada-card.open .match-card').first().click()
  await capturar(page, 2, 1)
  await page.getByRole('button', { name: 'Un gol más de Atlante' }).click()
  await expect(page.locator('#score-local')).toHaveValue('3')
  await page.getByText('Goles y tarjetas').click()
  await page.getByRole('button', { name: 'Agregar gol' }).click()
  await page.getByLabel('Jugador', { exact: true }).fill('Ana Goleadora')
  await expect(page.getByText('suman 1-0, distinto')).toBeVisible()
  await page.locator('.modal').getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: 'No', exact: true }).click()
  await ir(page, 'estadisticas')
  await expect(page.getByText('Ana Goleadora')).toBeVisible()
  await page.getByRole('button', { name: 'Deshacer' }).click()
  await expect(page.getByText('Todavía no hay datos')).toBeVisible()
  await ir(page, 'ajustes')
  await page.getByRole('button', { name: 'Volver atrás' }).first().click() // deshace el deshacer
  await guardado(page)
  await page.reload()
  await page.locator('.app').waitFor()
  await ir(page, 'estadisticas')
  await expect(page.getByText('Ana Goleadora')).toBeVisible()
})

test('dos dispositivos capturan a la vez y no se pierde nada', async ({ page, browser, request }) => {
  const c = await cuenta(request)
  const p2 = await (await browser.newContext()).newPage()
  await Promise.all([entrar(page, c), entrar(p2, c)])
  for (const [p, i] of [[page, 0], [p2, 1]]) {
    await ir(p, 'jornadas/1')
    await p.locator('.jornada-card.open .match-card').nth(i).click()
    await capturar(p, 4, i)
    await p.locator('.modal').getByRole('button', { name: 'Guardar' }).click()
  }
  await expect.poll(async () => (await leer(request, c)).torneos[0].jornadas[0].partidos.filter(p => p.golesLocal === 4).length, { timeout: 12000 }).toBe(2)
})

test('sin internet: abre, captura y sube al volver la señal', async ({ page, context, request, browserName }) => {
  const c = await cuenta(request)
  await entrar(page, c)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => navigator.serviceWorker.controller)
  await context.setOffline(true)
  if (browserName === 'chromium') await context.route('**/api/**', r => r.abort()) // tras recargar, Chrome a veces deja pasar peticiones sin conexión
  await page.reload()
  await page.locator('.app').waitFor()
  await ir(page, 'jornadas/1')
  await page.locator('.jornada-card.open .match-card').first().click()
  await capturar(page, 7, 0)
  await page.locator('.modal').getByRole('button', { name: 'Guardar' }).click()
  await expect(page.locator('.side-guardado')).toContainText('Sin conexión')
  await page.reload()
  await page.locator('.app').waitFor()
  for (const m of ['calendario', 'graficas', 'simulador', 'equipos']) await ir(page, m) // módulos que no se habían abierto
  expect((await leer(request, c)).torneos[0].jornadas[0].partidos.some(p => p.golesLocal === 7)).toBe(false)
  await context.unroute('**/api/**')
  await context.setOffline(false)
  await expect.poll(async () => (await leer(request, c)).torneos[0].jornadas[0].partidos.some(p => p.golesLocal === 7), { timeout: 16000 }).toBe(true)
})

test('instalar y avisos: se invita en Inicio, y un aviso se muestra', async ({ page, context, request }) => {
  await entrar(page, await cuenta(request))
  const tarjeta = page.locator('.estrenar')
  await expect(tarjeta).toContainText('Instalar la app')
  await expect(tarjeta.getByRole('button', { name: 'Activar' })).toBeVisible()
  await tarjeta.getByRole('button', { name: 'Ocultar' }).click()
  await page.reload()
  await page.locator('#tab-inicio').waitFor()
  await expect(tarjeta).toHaveCount(0)

  await context.grantPermissions(['notifications'])
  await page.evaluate(() => navigator.serviceWorker.ready)
  const cdp = await context.newCDPSession(page)
  let registro
  cdp.on('ServiceWorker.workerRegistrationUpdated', e => { registro = e.registrations.at(-1)?.registrationId ?? registro })
  await cdp.send('ServiceWorker.enable')
  await expect.poll(() => registro).toBeTruthy()
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: 'http://localhost:5199', registrationId: registro, data: JSON.stringify({ titulo: 'Casa', texto: 'Ana: hola', url: '/#/grupos', id: 'com-1' }) })
  await expect.poll(() => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => [n.title, n.body, n.data.url]))).toEqual([['Casa', 'Ana: hola', '/#/grupos']])
})

test.describe('primera visita', () => {
  test.use({ serviceWorkers: 'block' }) // todavía sin copia en el dispositivo
  test('una sección que se corta al descargar se reintenta sola', async ({ page, request }) => {
    let cortes = 0
    await page.route(/\/assets\/InicioTab-.*\.js/, r => (cortes++ ? r.continue() : r.abort()))
    await entrar(page, await cuenta(request))
    await expect(page.locator('#tab-inicio')).toContainText('Próximo partido')
    expect(cortes).toBeGreaterThan(1)
  })
})

test('dentro de otra app invita a abrir el navegador', async ({ browser }) => {
  const ver = async userAgent => {
    const p = await (await browser.newContext({ userAgent })).newPage()
    await p.goto('/')
    await p.locator('.auth-submit').waitFor()
    return p
  }
  const ig = await ver('Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Instagram 320.0')
  await expect(ig.getByText('Ábrela en tu navegador')).toBeVisible()
  await expect(ig.getByRole('link', { name: 'Abrir' })).toHaveAttribute('href', /^intent:\/\/localhost:5199\/.*scheme=https/)
  const fb = await ver('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]')
  await expect(fb.getByRole('button', { name: 'Copiar dirección' })).toBeVisible()
  await expect(fb.getByRole('link', { name: 'Abrir' })).toHaveCount(0)
  // En una pantalla baja se llega a toda la tarjeta
  await fb.setViewportSize({ width: 640, height: 320 })
  const extremos = await fb.locator('.auth-screen').evaluate(e => {
    const c = e.querySelector('.auth-card'), r = []
    e.scrollTop = 0; r.push(c.getBoundingClientRect().top >= 0)
    e.scrollTop = 1e5; r.push(c.getBoundingClientRect().bottom <= innerHeight)
    return r
  })
  expect(extremos).toEqual([true, true])
  const safari = await ver('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
  await expect(safari.getByText('Ábrela en tu navegador')).toHaveCount(0)
})

test('salir borra los datos del dispositivo', async ({ page, request }) => {
  await entrar(page, await cuenta(request))
  await page.locator('.side-salir').click()
  await page.locator('.auth-card').waitFor()
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([])
})

test('torneo borrado por error se recupera', async ({ page, request }) => {
  const c = await cuenta(request, { jugadas: 2 })
  await entrar(page, c)
  await page.locator('#btn-manage-torneos').click()
  await page.getByTitle('Eliminar').click()
  await page.locator('.confirm-dialog, .modal-xs, .modal-backdrop').last().getByRole('button', { name: 'Eliminar', exact: true }).click()
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await ir(page, 'ajustes')
  await page.getByRole('button', { name: 'Recuperar' }).click()
  await guardado(page)
  expect(partidoDe(await leer(request, c), 1).jugado).toBe(true)
})

for (const [titulo, ancho, ajustes, tema] of [
  ['celular', 390, { equipo: 'tigres', texto: 'grande' }, 'equipo'],
  ['computadora', 1280, { equipo: 'america', neon: true }, 'medianoche'],
]) {
  test(`todas las pantallas caben y abren (${titulo})`, async ({ page, request }) => {
    test.setTimeout(45000)
    await page.setViewportSize({ width: ancho, height: 820 })
    await entrar(page, await cuenta(request, { jugadas: 6, ajustes, tema }))
    for (const m of ['inicio', 'calendario', 'jornadas/6', 'tabla', 'liguilla', 'concacaf', 'pronosticos', 'grupos', 'simulador', 'equipos', 'estadisticas', 'graficas', 'ajustes', 'pantalla']) {
      await ir(page, m)
      await page.waitForTimeout(350)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), m).toBeLessThanOrEqual(0)
      if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${titulo}-${m.split('/')[0]}.png`, fullPage: !['pantalla', 'jornadas/6', 'calendario'].includes(m) })
    }
    await page.getByRole('button', { name: 'Salir' }).last().click()
    await ir(page, 'simulador')
    await page.getByRole('button', { name: 'Llenar todo' }).click()
    await expect(page.getByText('Tabla simulada')).toBeVisible()
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${titulo}-sim2.png` })
    await page.getByRole('button', { name: 'Probabilidad' }).click()
    await expect(page.getByText('Qué necesita')).toBeVisible()
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${titulo}-prob.png` })
    await ir(page, 'graficas')
    await page.getByRole('button', { name: 'Repetición' }).click()
    await page.getByRole('button', { name: 'Reproducir' }).click()
    await expect(page.locator('.rep-controles strong')).toHaveText('Jornada 6', { timeout: 12000 })
    if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/${titulo}-rep.png` })
  })
}

test('buscador, tablas alternas y ficha', async ({ page, request }) => {
  await entrar(page, await cuenta(request, { jugadas: 3 }))
  await page.keyboard.press('Control+k')
  await page.getByRole('combobox', { name: 'Buscar' }).fill('jornada 1')
  await expect(page.locator('#buscador-lista li').first()).toContainText('Jornada 1')
  await page.getByRole('combobox', { name: 'Buscar' }).fill('america')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/equipos\/america/)
  await expect(page.locator('.equipo-titulo')).toContainText('América')
  await page.keyboard.press('/')
  await page.getByRole('combobox', { name: 'Buscar' }).fill('tigres atlas')
  await page.locator('#buscador-lista li').first().click()
  await expect(page).toHaveURL(/calendario\/2027-02-06/)
  await expect(page.locator('.cal-detalle h3')).toContainText('6 de febrero')
  await ir(page, 'tabla')
  await page.getByRole('button', { name: 'De local' }).click()
  await expect(page.locator('.standings-table tbody tr')).toHaveCount(18)
})

test('temas: equipo, creador y código', async ({ page, request }) => {
  const c = await cuenta(request, { ajustes: { equipo: 'cruzazul' } })
  await entrar(page, c)
  await ir(page, 'ajustes')
  const fondo = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())
  await page.getByRole('radio', { name: /^Cruz Azul/ }).click()
  const deEquipo = await fondo()
  await page.getByText('Versión oscura').click()
  expect(await fondo()).not.toBe(deEquipo)
  await page.getByRole('button', { name: 'Crear mi tema' }).click()
  await page.getByLabel('Código de un tema').fill('EME-101820-FF7A00-000000')
  await page.getByRole('button', { name: 'Cargar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar este tema' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'propio')
  await page.getByRole('radio', { name: /^Cancha/ }).click()
  expect(await fondo()).toBe('#f3f5f4') // no quedan colores del tema anterior
})

test('pronósticos: se guardan y se cierran al empezar', async ({ page, request }) => {
  const c = await cuenta(request)
  await entrar(page, c)
  await ir(page, 'pronosticos')
  await page.locator('.sim-partido input').nth(0).fill('2')
  await page.locator('.sim-partido input').nth(1).fill('1')
  await guardado(page)
  expect(Object.values((await leer(request, c)).torneos[0].pronosticos)).toEqual([{ l: 2, v: 1, t: expect.any(Number) }])
  await page.getByLabel('Jornada').selectOption('1')
  await expect(page.locator('.sim-partido input')).toHaveCount(0)
})

test('grupo: invitar, pronosticar, repartir puntos y comentar', async ({ page, browser, request }) => {
  const [a, b] = [await cuenta(request, { jugadas: 6 }), await cuenta(request)]
  await entrar(page, a)
  await ir(page, 'grupos')
  await page.getByLabel('Nombre').fill('La familia')
  await page.getByRole('button', { name: 'Crear grupo' }).click()
  await expect(page.locator('h2', { hasText: 'La familia' })).toBeVisible()
  await expect(page.getByLabel('Jornada', { exact: true })).toHaveValue('7') // la primera que sigue abierta
  const id = (await page.evaluate(() => location.hash)).split('/').pop()
  const api = async (c, action, datos) => (await request.post('/api/grupos', { headers: { Authorization: `Bearer ${c.token}` }, data: { action, id, ...datos } })).json()
  const { codigo } = await api(a, 'ver')

  // La invitación se abre sin sesión y continúa después de entrar
  const p2 = await (await browser.newContext()).newPage()
  await p2.clock.install({ time: new Date('2027-02-16T18:00:00Z') })
  await p2.goto(`/#/grupos/${id}.${codigo}`)
  await p2.locator('input[autocomplete=username]').fill(b.nombre)
  await p2.locator('input[autocomplete=current-password]').fill(CLAVE)
  await p2.getByRole('button', { name: 'Entrar', exact: true }).click()
  await p2.getByRole('button', { name: 'Entrar al grupo' }).click()
  await p2.getByRole('button', { name: 'Escribir mis pronósticos' }).click()
  await p2.locator('.sim-partido input').nth(0).fill('2')
  await p2.locator('.sim-partido input').nth(1).fill('1')
  await expect(p2.getByText('Tus grupos ya tienen estos pronósticos')).toBeVisible()

  // Quien creó el grupo ve que ya pronosticó, pero no el marcador
  await page.reload()
  await expect(page.locator('.grupo-partido').first()).toContainText('Ya pronosticaron 1 de 2')
  await expect(page.locator('.grupo-partido').first()).not.toContainText('2-1')
  await page.locator('.grupo-partido').first().getByRole('button', { name: 'Comentar' }).click()
  await page.getByLabel('Escribe un comentario').fill('<b>¡Vamos!</b>')
  await page.getByRole('button', { name: 'Enviar' }).click()
  await expect(page.locator('.comentarios li')).toContainText('<b>¡Vamos!</b>') // se muestra como texto
  await p2.goto(`/#/grupos/${id}`)
  await p2.getByRole('button', { name: '1 comentario' }).click()
  await p2.getByRole('button', { name: 'Reaccionar' }).click()
  await p2.getByRole('button', { name: 'Risa' }).click()
  await expect(p2.getByRole('button', { name: 'Risa: 1' })).toHaveAttribute('aria-pressed', 'true')
  await expect(p2.getByRole('button', { name: 'Eliminar grupo' })).toHaveCount(0)
  if (process.env.FOTOS) for (const [w, n] of [[390, 'celular'], [1280, 'computadora']]) {
    await p2.setViewportSize({ width: w, height: 820 }); await p2.screenshot({ path: `${process.env.FOTOS}/${n}-grupo.png`, fullPage: true })
    expect(await p2.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  }
  await page.getByRole('button', { name: 'Eliminar grupo' }).click()
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(page.getByText('Crear un grupo')).toBeVisible()
  expect((await api(b, 'ver')).error).toMatch(/ya no existe/)
})

test('imágenes para compartir y cara a cara', async ({ page, request }) => {
  test.setTimeout(40000)
  const c = await cuenta(request, { jugadas: 3, ajustes: { equipo: 'tigres' } })
  const datos = await leer(request, c)
  datos.torneos[0].pronosticos = Object.fromEntries(datos.torneos[0].jornadas[2].partidos.map((p, i) => [p.id, { l: p.golesLocal, v: i % 2 ? p.golesVisitante : p.golesVisitante + 1 }]))
  await request.post('/api/data?v=2', { headers: { Authorization: `Bearer ${c.token}` }, data: { rev: 1, datos } })
  await entrar(page, c)
  const foto = async nombre => {
    const img = page.locator('.tarjeta img')
    await img.waitFor()
    await page.waitForTimeout(300)
    expect(await img.evaluate(i => [i.naturalWidth, i.naturalHeight])).toEqual([1080, 1350])
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Compartir', exact: true }).click()])
    expect(d.suggestedFilename()).toMatch(/\.png$/)
    if (process.env.FOTOS) await d.saveAs(`${process.env.FOTOS}/imagen-${nombre}.png`)
  }
  await ir(page, 'tabla')
  await page.getByRole('button', { name: 'Crear imagen' }).click()
  await foto('tabla')
  await page.getByRole('button', { name: 'Mis aciertos' }).click()
  await foto('aciertos')
  await page.getByRole('button', { name: 'Resultados', exact: true }).click()
  await foto('jornada')
  await page.getByLabel('Partido', { exact: true }).selectOption({ index: 1 })
  await foto('partido')
  await page.getByRole('button', { name: 'Cerrar' }).click()
  await ir(page, 'equipos/tigres')
  await page.getByLabel('Rival').selectOption('santos') // jornada 1
  await expect(page.locator('.cara .lista-simple li')).toHaveCount(1)
  await expect(page.locator('.cara')).toContainText('Clausura 2027, Jornada 1')
  if (process.env.FOTOS) await page.locator('.cara').screenshot({ path: `${process.env.FOTOS}/cara.png` })
})

// Lo publicado llega a todas las cuentas: en su propio servidor no altera las demás pruebas
test.describe('publicar', () => {
test.use({ baseURL: 'http://localhost:5198' })
test('el administrador publica y a los demás les llega', async ({ page, browser, request, baseURL }) => {
  const c = await cuenta(request, { nombre: 'admin', jugadas: 1 })
  const otro = await cuenta(request)
  await entrar(page, c)
  await ir(page, 'admin')
  await page.getByRole('button', { name: 'Publicar para todos' }).click()
  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await page.getByText('Publicado para todas las cuentas').waitFor()
  const p2 = await (await browser.newContext({ baseURL })).newPage()
  await entrar(p2, otro)
  await expect(p2.locator('.side-torneo-pie')).toContainText('9 de 153')
  await expect(p2.locator('[data-tab=admin]')).toHaveCount(0)
  await request.delete('/api/publicado', { headers: { Authorization: `Bearer ${c.token}` }, data: { id: 't-clausura-2027' } })
})
})

test('enlace de contraseña vencido', async ({ page }) => {
  await page.goto('/#/restablecer/abc.def')
  await page.locator('input[autocomplete=new-password]').fill('nueva-clave')
  await page.getByRole('button', { name: 'Guardar y entrar' }).click()
  await expect(page.getByText('El enlace venció')).toBeVisible()
})

test.describe('gestos', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 800 } })
  test('deslizar cambia de mes y ajusta el marcador', async ({ page, request }) => {
    await entrar(page, await cuenta(request))
    const cdp = await page.context().newCDPSession(page)
    const deslizar = async (x1, y1, x2, y2) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] })
      for (let i = 1; i <= 5; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 5, y: y1 + (y2 - y1) * i / 5 }] })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    }
    await ir(page, 'calendario')
    await expect(page.locator('.cal-nav h3')).toContainText('febrero')
    const g = await page.locator('.cal-grid').boundingBox()
    await deslizar(g.x + 320, g.y + 80, g.x + 60, g.y + 85)
    await expect(page.locator('.cal-nav h3')).toContainText('marzo')
    await ir(page, 'jornadas/1')
    await page.locator('.jornada-card.open .match-card').first().click()
    await page.locator('.modal').evaluate(e => Promise.all(e.getAnimations().map(a => a.finished))) // se mide con la ventana quieta
    const m = await page.locator('#score-local').boundingBox()
    await deslizar(m.x + 20, m.y + 20, m.x + 20, m.y - 58)
    await expect(page.locator('#score-local')).toHaveValue('3')
  })
})
