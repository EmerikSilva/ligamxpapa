import { createHash } from 'crypto'
import { existsSync, readdirSync, readFileSync } from 'fs'
import { defineConfig, transformWithEsbuild } from 'vite'
import react from '@vitejs/plugin-react'
import { cssCompatible, NAVEGADORES } from './compat.config.js'

/** Genera sw.js con la lista de archivos de esta compilación, para que la app abra sin internet. */
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    async generateBundle(_, bundle) {
      const publicos = readdirSync('public').filter(f => !/^(google|captura)/.test(f)).map(f => `/${f}`)
      const archivos = ['/index.html', ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => `/${f}`), ...publicos]
      const huella = createHash('sha256').update(JSON.stringify(archivos))
      publicos.forEach(f => huella.update(readFileSync(`public${f}`)))
      huella.update(readFileSync('index.html'))
      const { code } = await transformWithEsbuild(readFileSync('src/sw.js', 'utf8'), 'sw.js', { target: NAVEGADORES })
      huella.update(code)
      this.emitFile({
        type: 'asset', fileName: 'sw.js',
        source: code.replace('__VERSION__', huella.digest('hex').slice(0, 12)).replace('__ARCHIVOS__', JSON.stringify(archivos)),
      })
    },
  }
}

/** Sirve /api en desarrollo con las mismas funciones que Vercel. Guarda en memoria: nunca toca los datos reales. */
function apiLocal() {
  const montar = server => {
    process.env.ALMACEN = 'memoria'
    process.env.TOKEN_SECRET ||= 'solo-para-desarrollo'
    process.env.ADMIN_USUARIOS ||= 'admin'
    // Las pruebas fijan la fecha: así no cambian de resultado cuando avanza la temporada
    if (process.env.HOY) { const real = Date.now, dif = Date.parse(process.env.HOY) - real(); Date.now = () => real() + dif }
    server.middlewares.use('/api', async (req, res) => {
      const url = new URL(req.url, 'http://local')
      const nombre = url.pathname.slice(1)
      if (!/^[a-z]+$/.test(nombre) || !existsSync(`api/${nombre}.js`)) { res.statusCode = 404; return res.end() }
      let cuerpo = ''
      for await (const parte of req) cuerpo += parte
      req.query = Object.fromEntries(url.searchParams)
      try { req.body = cuerpo ? JSON.parse(cuerpo) : undefined } catch { req.body = undefined }
      res.status = n => { res.statusCode = n; return res }
      res.json = o => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res }
      res.send = t => { res.end(t); return res }
      const { default: funcion } = await import(new URL(`./api/${nombre}.js`, import.meta.url).href)
      await funcion(req, res)
    })
  }
  return { name: 'api-local', configureServer: montar, configurePreviewServer: montar }
}

export default defineConfig({
  plugins: [react(), serviceWorker(), apiLocal()],
  css: { postcss: { plugins: [cssCompatible] } },
  build: {
    target: NAVEGADORES,
    sourcemap: false,
    minify: 'esbuild',
    cssMinify: true,
  },
})
