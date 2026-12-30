import { Conflicto, escribir, leer } from '../server/almacen.js'
import { Aviso, claveDatos, PUBLICADOS, ruta, sesion } from '../server/comun.js'

const VACIO = { torneoActualId: null, torneos: [] }

/*
 * v=2 (versión actual de la app): cada guardado dice de qué revisión parte. Si otro
 * dispositivo guardó antes, responde 409 con los datos actuales para que se combinen.
 * Sin v=2 (una pestaña abierta con la versión anterior): se guarda como siempre.
 */
export default ruta({ GET: 1, POST: 1 }, async (req, res) => {
  const uid = sesion(req)
  const v2 = req.query?.v === '2'
  const actual = await leer(claveDatos(uid))
  const { _rev = 0, ...datos } = actual?.datos || VACIO

  if (req.method === 'GET') {
    if (!v2) return res.json(datos)
    const publicados = await leer(PUBLICADOS).catch(() => null)
    return res.json({ datos, rev: _rev, publicados: publicados?.datos.lista || [] })
  }

  const cuerpo = v2 ? req.body?.datos : req.body
  if (!cuerpo || typeof cuerpo !== 'object' || !Array.isArray(cuerpo.torneos)) throw new Aviso('Datos inválidos.', 400)
  if (v2 && req.body.rev !== _rev) return res.status(409).json({ datos, rev: _rev })
  try {
    await escribir(claveDatos(uid), { ...cuerpo, _rev: _rev + 1 }, actual?.version ?? null)
  } catch (e) {
    if (!(e instanceof Conflicto)) throw e
    const { _rev: rev = 0, ...nuevos } = (await leer(claveDatos(uid)))?.datos || VACIO
    return res.status(409).json({ datos: nuevos, rev })
  }
  return res.json({ ok: true, rev: _rev + 1 })
})
