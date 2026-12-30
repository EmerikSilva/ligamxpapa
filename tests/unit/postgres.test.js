import './ayuda.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { Conflicto, crearPostgres } from '../../server/almacen.js'

test('postgres: copia lo que había en blob, controla versiones y no revive lo borrado', async () => {
  const db = new PGlite()
  const viejos = new Map([['liga-mx/a', 'uno']])
  let falla = false
  const respaldo = {
    leer: async k => { if (falla) throw new Error('blob caído'); return viejos.has(k) ? { crudo: viejos.get(k), version: 'e' } : null },
    borrar: async k => { viejos.delete(k) }, listar: async p => [...viejos.keys()].filter(k => k.startsWith(p)),
  }
  const pg = crearPostgres(async (q, v) => (await db.query(q, v)).rows, respaldo)
  assert.deepEqual(await pg.leer('liga-mx/a'), { crudo: 'uno', version: 1 })
  assert.equal(await pg.escribir('liga-mx/a', 'dos', 1), 2)
  assert.equal(viejos.get('liga-mx/a'), 'uno') // el original queda intacto
  await assert.rejects(pg.escribir('liga-mx/a', 'tres', 1), Conflicto)
  await assert.rejects(pg.escribir('liga-mx/a', 'tres', null), Conflicto)
  assert.equal((await pg.leer('liga-mx/a')).crudo, 'dos')
  assert.equal(await pg.leer('liga-mx/b'), null)
  assert.equal(await pg.escribir('liga-mx/b', 'x', null), 1)
  assert.deepEqual((await pg.listar('liga-mx/')).sort(), ['liga-mx/a', 'liga-mx/b'])
  falla = true
  await assert.rejects(pg.leer('liga-mx/c'), /blob caído/) // nunca "no existe"
  falla = false
  await pg.borrar('liga-mx/a')
  assert.equal(await pg.leer('liga-mx/a'), null)
  await db.close()
})
