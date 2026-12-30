import './ayuda.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'http'

// Servidor que imita a Vercel Blob: comprueba que se piden bien las escrituras condicionadas
test('blob: lee, guarda con versión y detecta conflictos', async () => {
  const guardado = new Map()
  let v = 0
  const srv = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x')
    const json = (n, o) => { res.writeHead(n, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
    const url = k => `http://localhost:${srv.address().port}/archivo/${k}`
    if (u.pathname.startsWith('/archivo/')) return res.end(guardado.get(u.pathname.slice(9)).crudo)
    if (req.method === 'PUT') {
      let crudo = ''
      for await (const c of req) crudo += c
      const k = u.searchParams.get('pathname'), hay = guardado.get(k)
      if (req.headers['x-if-match'] && req.headers['x-if-match'] !== hay?.etag) return json(412, { error: { code: 'precondition_failed', message: 'ETag mismatch' } })
      if (hay && req.headers['x-allow-overwrite'] !== '1') return json(400, { error: { code: 'bad_request', message: 'This blob already exists, use `allowOverwrite: true` if you want to overwrite it.' } })
      const x = { crudo, etag: `"e${++v}"` }
      guardado.set(k, x)
      return json(200, { url: url(k), downloadUrl: url(k), pathname: k, contentType: 'text/plain', contentDisposition: '', etag: x.etag })
    }
    const k = u.searchParams.get('url')
    const x = guardado.get(k)
    if (!x) return json(404, { error: { code: 'not_found', message: 'no' } })
    json(200, { url: url(k), downloadUrl: url(k), pathname: k, size: 1, uploadedAt: new Date().toISOString(), contentType: 'text/plain', contentDisposition: '', cacheControl: '', etag: x.etag })
  })
  await new Promise(r => srv.listen(0, r))
  process.env.VERCEL_BLOB_API_URL = `http://localhost:${srv.address().port}`
  process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_prueba_abc'
  delete process.env.ALMACEN
  const { Conflicto, escribir, leer, modificar, tipoAlmacen } = await import('../../server/almacen.js')
  assert.equal(await tipoAlmacen(), 'blob')
  assert.equal(await leer('a.json'), null)
  const e1 = await escribir('a.json', { n: 1 })
  assert.deepEqual(await leer('a.json'), { datos: { n: 1 }, version: e1 })
  await assert.rejects(escribir('a.json', { n: 9 }), Conflicto)
  await escribir('a.json', { n: 2 }, e1)
  await assert.rejects(escribir('a.json', { n: 9 }, e1), Conflicto)
  await Promise.all([1, 2, 3].map(() => modificar('a.json', null, d => ({ n: d.n + 1 }))))
  assert.equal((await leer('a.json')).datos.n, 5)
  srv.closeAllConnections(); srv.close()
})
