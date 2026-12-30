import assert from 'node:assert/strict'
import { test } from 'node:test'
import postcss from 'postcss'
import { cssCompatible, sinIs } from '../../compat.config.js'

const css = t => postcss([cssCompatible]).process(t, { from: undefined }).css.replace(/\s+/g, ' ')

test('color-mix lleva antes un color que cualquier navegador entiende', () => {
  assert.match(css('a { color: color-mix(in srgb, var(--x) 12%, transparent) }'), /color: rgba\(128,128,128,0\.12\); color: color-mix/)
  assert.match(css('a { color: color-mix(in srgb, var(--x) 88%, var(--y)) }'), /color: var\(--x\); color: color-mix/)
  assert.match(css('a { color: color-mix(in srgb, var(--x) 30%, var(--y)) }'), /color: var\(--y\); color: color-mix/)
  assert.throws(() => css('a { color: color-mix(in oklch, red, blue) }'), /sin alternativa/)
})
test('las variables con color-mix quedan dentro de @supports', () => {
  assert.match(css(':root { --a: color-mix(in srgb, var(--x) 10%, transparent); --b: 1px }'), /^:root \{ --a: rgba\(128,128,128,0\.1\); --b: 1px \} ?@supports .*:root ?\{ --a: color-mix/)
})
test(':is() se repite desarrollado', () => {
  assert.deepEqual(sinIs(':is(.a, .b) :is(i, u) + p'), ['.a i + p', '.a u + p', '.b i + p', '.b u + p'])
})
test('at y hasOwn funcionan donde no existen', async () => {
  const { at } = Array.prototype, { hasOwn } = Object
  delete Array.prototype.at; delete String.prototype.at; delete Object.hasOwn
  await import('../../src/utils/compat.js')
  assert.notEqual(Array.prototype.at, at)
  assert.deepEqual([[1, 2, 3].at(-1), [1].at(4), 'hola'.at(0), Object.hasOwn({ a: 1 }, 'a'), Object.hasOwn({}, 'toString')], [3, undefined, 'h', true, false])
  Object.hasOwn = hasOwn
})
