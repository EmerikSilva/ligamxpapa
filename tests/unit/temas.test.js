import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'fs'
import { codigoDeTema, coloresDeEquipo, contraste, crearTema, temaDeCodigo } from '../../src/utils/color.js'
import { LIGA_MX_TEAMS } from '../../src/data/teams.js'
import { TEMAS } from '../../src/data/temas.js'

function revisar(v, nombre) {
  for (const t of ['--text', '--text-md', '--text-sm', '--accent', '--ok', '--gold', '--red', '--orange', '--blue', '--concacaf'].filter(k => v[k])) {
    for (const f of ['--bg', '--surface', '--card']) assert.ok(contraste(v[t], v[f]) >= 4.5, `${nombre}: ${t} ${v[t]} sobre ${f} ${v[f]} = ${contraste(v[t], v[f]).toFixed(2)}`)
  }
  assert.ok(contraste(v['--accent'], v['--on-accent']) >= 4.5, `${nombre}: botón`)
  if (v['--side-text']) for (const t of ['--side-text', '--side-text-md']) assert.ok(contraste(v[t], v['--side']) >= 4.5, `${nombre}: ${t} en el menú`)
}

test('los 8 temas y sus versiones neón se leen bien', () => {
  const css = readFileSync('css/temas.css', 'utf8')
  const de = sel => Object.fromEntries([...(css.split(sel)[1]?.split('}')[0] || '').matchAll(/(--[\w-]+): (#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]))
  for (const t of TEMAS) {
    const v = de(`[data-tema="${t.id}"] {`)
    assert.ok(v['--card'], t.id); revisar(v, t.id)
    if (t.oscuro) revisar({ ...v, ...de('\n[data-neon] {'), ...de(`[data-tema="${t.id}"][data-neon] {`) }, `${t.id} neón`)
  }
})
test('el tema de cada equipo se lee bien, claro y oscuro', () => {
  for (const t of LIGA_MX_TEAMS) for (const o of [false, true]) { const x = crearTema(coloresDeEquipo(t, o)); assert.equal(x.oscuro, o, t.id); revisar(x.vars, `${t.name} ${o ? 'oscuro' : 'claro'}`) }
})
test('cualquier combinación del creador se lee bien', () => {
  let s = 7
  const azar = () => `#${((s = (s * 1103515245 + 12345) & 0x7fffffff) & 0xffffff).toString(16).padStart(6, '0')}`
  for (let i = 0; i < 600; i++) { const c = { fondo: azar(), acento: azar(), menu: azar() }; revisar(crearTema(c).vars, codigoDeTema(c)); assert.deepEqual(temaDeCodigo(codigoDeTema(c)), c) }
  assert.equal(temaDeCodigo('EME-123'), null)
})
