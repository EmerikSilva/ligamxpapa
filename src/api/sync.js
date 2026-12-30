import { enviarDatos, pedirDatos } from './client'
import { combinar, igual } from '../utils/combinar'
import { recortar } from '../utils/historial'
import { preparar } from '../utils/publicados'

/*
 * Mantiene iguales los datos de este dispositivo, los de otras pestañas y los del servidor.
 * Cada cambio se guarda al momento en el dispositivo y se sube poco después. Sin conexión
 * espera. Si otro dispositivo guardó antes, combina ambos cambios y vuelve a subir.
 *
 * base = lo último que coincidía con el servidor; actual = lo que ve la persona.
 */
const LLAVE = 'lmx-datos'
const ESPERA = 1200
const REINTENTO = 5000 // se duplica en cada fallo, hasta un minuto: no todos los navegadores avisan cuando vuelve la señal

export const almacenLocal = {
  leer(k) { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } },
  escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } },
  borrar(k) { try { localStorage.removeItem(k) } catch { /* sin almacenamiento */ } },
}

export function crearSync({ onDatos, onEstado }) {
  let uid = null, recordar = false, publicados = []
  let base = null, actual = null, rev = 0, pendiente = false
  let enviando = null, timer = null, ultimaRevision = 0, fallos = 0

  const juntar = remoto => { const r = combinar(base, actual, remoto); return r.historial ? { ...r, historial: recortar(r.historial) } : r }
  const enDisco = () => { if (recordar) almacenLocal.escribir(LLAVE, { uid, rev, pendiente, publicados, actual, base: pendiente ? base : undefined }) }
  const reintentar = () => programar(Math.min(60000, REINTENTO * 2 ** fallos++))
  const programar = ms => { clearTimeout(timer); timer = setTimeout(subir, ms) }

  async function iniciar(id, guardarEnDispositivo) {
    detener()
    uid = id; recordar = guardarEnDispositivo
    const local = recordar ? almacenLocal.leer(LLAVE) : null
    const mio = local?.uid === id && local.actual?.torneos ? local : null
    const r = await pedirDatos()
    if (uid !== id) return { cancelado: true }
    if (r.estado === 200) {
      publicados = r.publicados
      const remoto = preparar(r.datos, publicados)
      const nuevo = !r.datos.torneos.length && !mio?.pendiente
      if (mio?.pendiente) { base = mio.base; actual = mio.actual; actual = juntar(remoto); pendiente = true } else actual = remoto
      base = remoto; rev = r.rev
      enDisco()
      ultimaRevision = Date.now()
      if (pendiente) { onEstado('guardando'); programar(0) } else onEstado('guardado')
      return { datos: actual, nuevo }
    }
    if (r.estado === 401) { uid = null; return { sesion: true, error: r.error } }
    if (!mio) { uid = null; return { error: r.error } }
    ;({ actual, rev, pendiente } = mio)
    publicados = mio.publicados || []
    base = mio.base || actual
    onEstado(r.estado ? 'error' : 'sin-conexion')
    if (pendiente) reintentar()
    return { datos: actual }
  }

  function guardar(datos) {
    if (!uid) return
    actual = datos
    pendiente = true
    enDisco()
    onEstado(navigator.onLine === false ? 'sin-conexion' : 'guardando')
    programar(ESPERA)
  }

  function subir() {
    clearTimeout(timer)
    if (!uid || !pendiente) return Promise.resolve()
    return (enviando ||= ciclo().finally(() => { enviando = null }))
  }

  async function ciclo() {
    const id = uid
    for (let i = 0; i < 6; i++) {
      const enviado = actual
      const r = await enviarDatos(enviado, rev)
      if (uid !== id) return
      if (r.estado === 200) {
        fallos = 0
        base = enviado; rev = r.rev
        pendiente = actual !== enviado
        enDisco()
        if (!pendiente) return onEstado('guardado')
      } else if (r.estado === 409 && r.datos) {
        const remoto = preparar(r.datos, publicados)
        actual = juntar(remoto)
        base = remoto; rev = r.rev
        enDisco()
        onDatos(actual)
      } else {
        onEstado(r.estado === 0 ? 'sin-conexion' : r.estado === 401 ? 'sesion' : 'error')
        if (r.estado !== 401) reintentar()
        return
      }
    }
    programar(ESPERA)
  }

  /** Trae lo que haya cambiado en otro dispositivo. */
  async function revisar(forzar) {
    if (!uid) return
    if (pendiente) return subir()
    if (!forzar && Date.now() - ultimaRevision < 60000) return
    ultimaRevision = Date.now()
    const id = uid
    const r = await pedirDatos()
    if (uid !== id || pendiente) return
    if (r.estado !== 200) return onEstado(r.estado === 0 ? 'sin-conexion' : r.estado === 401 ? 'sesion' : 'error')
    onEstado('guardado')
    const cambio = r.rev !== rev || !igual(r.publicados, publicados)
    publicados = r.publicados
    if (!cambio) return
    base = actual = preparar(r.datos, publicados); rev = r.rev
    enDisco()
    onDatos(actual)
  }

  // Otra pestaña de este navegador guardó algo
  function deOtraPestana(e) {
    if (e.key !== LLAVE || !uid || !recordar || !e.newValue) return
    let otra
    try { otra = JSON.parse(e.newValue) } catch { return }
    if (otra.uid !== uid) return
    const antes = actual
    actual = juntar(otra.actual)
    if (otra.rev > rev) { rev = otra.rev; base = otra.base || otra.actual }
    if (otra.pendiente || pendiente) { pendiente = !igual(actual, base); if (pendiente) programar(ESPERA * 2) }
    if (!igual(actual, antes)) onDatos(actual)
  }
  const alVolver = () => { if (document.visibilityState === 'visible') revisar(); else subir() }
  const alConectar = () => revisar(true)
  const sinRed = () => { if (uid) onEstado('sin-conexion') }

  function escuchar() {
    window.addEventListener('storage', deOtraPestana)
    window.addEventListener('online', alConectar)
    window.addEventListener('offline', sinRed)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      window.removeEventListener('storage', deOtraPestana)
      window.removeEventListener('online', alConectar)
      window.removeEventListener('offline', sinRed)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }

  function detener() {
    clearTimeout(timer)
    uid = null; base = actual = null; rev = 0; fallos = 0; pendiente = false; publicados = []
  }

  return { iniciar, guardar, subir, escuchar, publicados: () => publicados, revisar, hayPendientes: () => pendiente, cerrar() { detener(); almacenLocal.borrar(LLAVE) } }
}
