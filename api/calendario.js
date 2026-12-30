import { firmar, firmaValida, valorDe } from '../server/cripto.js'
import { leer } from '../server/almacen.js'
import { claveDatos, PUBLICADOS, ruta, sesion, sitio } from '../server/comun.js'
import { crearICS } from '../src/utils/ics.js'
import { preparar } from '../src/utils/publicados.js'

/** Con sesión devuelve la dirección para suscribirse; con ?c=… entrega el calendario actualizado. */
export default ruta({ GET: 1 }, async (req, res) => {
  const enlace = req.query?.c
  if (!enlace) return res.json({ url: `${sitio()}/api/calendario?c=${firmar('ics', sesion(req))}` })
  if (!firmaValida('ics', enlace)) return res.status(404).end()
  const [guardado, publicados] = await Promise.all([leer(claveDatos(valorDe(enlace))), leer(PUBLICADOS)])
  const datos = preparar(guardado?.datos || {}, publicados?.datos.lista)
  const torneo = datos.torneos.find(t => t.id === datos.torneoActualId) || datos.torneos[0]
  if (!torneo) return res.status(404).end()
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
  res.setHeader('Cache-Control', 'private, max-age=1800')
  return res.status(200).send(crearICS(torneo, datos.ajustes?.equipo).texto)
})
