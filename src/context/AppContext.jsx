import { createContext, useContext, useState, useCallback, useEffect, useMemo, useRef } from 'react'
import * as api from '../api/client'
import { almacenLocal, crearSync } from '../api/sync'
import { initialLiguilla } from '../utils/liguilla'
import { deshacer as aplicarDeshacer, registrar } from '../utils/historial'
import { preparar } from '../utils/publicados'
import { temaResuelto } from '../data/temas'
import { AJUSTES_INICIALES } from '../data/ajustes'
import { desactivarAvisos } from '../utils/avisos'
import { usarReloj12 } from '../utils/datetime'

const AppContext = createContext(null)
const VACIO = { torneoActualId: null, torneos: [] }
const SESION = 'lmx-sesion'

let puestas = []
function aplicarPreferencias(tema, a) {
  const html = document.documentElement
  html.dataset.tema = tema.id
  html.dataset.texto = a.texto
  html.toggleAttribute('data-neon', a.neon && tema.oscuro)
  html.toggleAttribute('data-compacto', a.compacto)
  html.toggleAttribute('data-quieto', !a.animaciones)
  // Los temas de equipo y personales no están en la hoja de estilos: se escriben aquí
  puestas.filter(v => !(v in tema.vars)).forEach(v => html.style.removeProperty(v))
  Object.entries(tema.vars).forEach(([k, v]) => html.style.setProperty(k, v))
  html.style.colorScheme = tema.oscuro ? 'dark' : 'light'
  puestas = Object.keys(tema.vars)
  usarReloj12(a.hora12)
}

export function AppProvider({ children }) {
  const [authUser, setAuthUser] = useState(null)
  const [reanudando, setReanudando] = useState(() => !!almacenLocal.leer(SESION))
  const [torneoData, setTorneoData] = useState(VACIO)
  const [guardado, setGuardado] = useState('guardado')
  const [esNuevo, setEsNuevo] = useState(false)
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  const datos = useRef(VACIO)
  const recienHecho = useRef(null) // último cambio que se puede deshacer
  const sync = useRef(null)
  if (!sync.current) {
    sync.current = crearSync({ onDatos: d => { datos.current = d; setTorneoData(d) }, onEstado: setGuardado })
  }

  const currentTorneo = useMemo(
    () => torneoData.torneos.find(t => t.id === torneoData.torneoActualId) || torneoData.torneos[0] || null,
    [torneoData]
  )

  /** Único lugar donde cambian los datos: anota el historial, actualiza la pantalla y guarda. */
  const mutar = useCallback((cambio) => {
    const { datos: next, entrada } = registrar(datos.current, cambio(datos.current))
    if (next === datos.current) return
    if (entrada) recienHecho.current = { id: entrada.id, ts: Date.now() }
    datos.current = next
    setTorneoData(next)
    sync.current.guardar(next)
  }, [])

  const cambiarTorneo = useCallback((tid, fn) => mutar(d => ({ ...d, torneos: d.torneos.map(t => (t.id === tid ? fn(t) : t)) })), [mutar])
  const updateCurrentTorneo = useCallback(torneo => cambiarTorneo(torneo.id, () => torneo), [cambiarTorneo])

  const createTorneo = useCallback((nombre) => {
    const torneo = {
      id: `t${Date.now()}`, nombre: nombre.trim(), season: nombre.trim(),
      jornadas: [], liguilla: initialLiguilla(), _nj: 1, _np: 1,
    }
    mutar(d => ({ ...d, torneoActualId: d.torneoActualId || torneo.id, torneos: [...d.torneos, torneo] }))
    return torneo
  }, [mutar])

  const deleteTorneo = useCallback(tid => mutar(d => {
    const torneos = d.torneos.filter(t => t.id !== tid)
    return { ...d, torneos, torneoActualId: d.torneoActualId === tid ? (torneos[0]?.id || null) : d.torneoActualId }
  }), [mutar])
  const renameTorneo = useCallback((tid, nombre) => cambiarTorneo(tid, t => ({ ...t, nombre, season: nombre })), [cambiarTorneo])
  const setTorneoActual = useCallback(tid => mutar(d => ({ ...d, torneoActualId: tid })), [mutar])

  const quitarToast = useCallback(id => setToasts(prev => prev.filter(t => t.id !== id)), [])
  const deshacer = useCallback((id) => {
    if (!datos.current.historial?.some(e => e.id === id)) return
    mutar(d => aplicarDeshacer(d, id))
    recienHecho.current = null
  }, [mutar])

  const addToast = useCallback((msg, type = 'success', accion = null) => {
    const id = Date.now() + Math.random()
    // Si el mensaje acompaña a un cambio recién hecho, ofrece deshacerlo
    const h = recienHecho.current
    if (!accion && type !== 'error' && h && Date.now() - h.ts < 400) {
      accion = { texto: 'Deshacer', hacer: () => deshacer(h.id) }
      recienHecho.current = null
    }
    setToasts(prev => [...prev, { id, msg, type, accion }])
    setTimeout(() => quitarToast(id), accion ? 7000 : 3000)
  }, [deshacer, quitarToast])

  const ajustes = useMemo(() => ({ ...AJUSTES_INICIALES, ...torneoData.ajustes }), [torneoData.ajustes])
  const temaActivo = useMemo(() => temaResuelto(torneoData.tema, ajustes, torneoData.temaPropio), [torneoData.tema, torneoData.temaPropio, ajustes])
  // Se aplica durante el render, no en un efecto: la gráfica lee los colores ya cambiados
  aplicarPreferencias(temaActivo, ajustes)

  const guardarCampo = useCallback(cambio => mutar(d => ({ ...d, ...cambio(d) })), [mutar])
  const setTema = useCallback(id => guardarCampo(() => ({ tema: id })), [guardarCampo])
  const setTemaPropio = useCallback(colores => guardarCampo(() => ({ temaPropio: colores, tema: 'propio' })), [guardarCampo])
  const setAjuste = useCallback((clave, valor) => guardarCampo(d => ({ ajustes: { ...d.ajustes, [clave]: valor } })), [guardarCampo])
  const restaurarDatos = useCallback(data => mutar(d => ({ ...preparar(data, sync.current.publicados()), historial: d.historial })), [mutar])

  const guardarResultado = useCallback((jornadaId, partidoId, update) => {
    if (!update) return
    const tid = datos.current.torneos.find(t => t.id === datos.current.torneoActualId)?.id || datos.current.torneos[0]?.id
    cambiarTorneo(tid, t => ({
      ...t,
      jornadas: t.jornadas.map(j => String(j.id) !== String(jornadaId) ? j : {
        ...j, partidos: j.partidos.map(p => String(p.id) === String(partidoId) ? { ...p, ...update } : p),
      }),
    }))
  }, [cambiarTorneo])

  const entrar = useCallback(async (user, recordar) => {
    const r = await sync.current.iniciar(user.id, recordar)
    if (r.cancelado) return r
    if (r.sesion) { almacenLocal.borrar(SESION); api.clearToken(); return r }
    if (!r.datos) return r
    datos.current = r.datos
    setTorneoData(r.datos)
    setEsNuevo(!!r.nuevo)
    setAuthUser(user)
    return r
  }, [])

  const login = useCallback(async (user, recordar = true) => {
    const r = await entrar(user, recordar)
    if (r.datos && recordar) almacenLocal.escribir(SESION, { token: api.getToken(), user })
    if (r.error) addToast(`No se pudieron cargar tus datos. ${r.error}`, 'error')
    return r
  }, [entrar, addToast])

  const actualizarUsuario = useCallback((user) => {
    setAuthUser(user)
    const s = almacenLocal.leer(SESION)
    if (s) almacenLocal.escribir(SESION, { ...s, user })
  }, [])

  // Al volver a abrir la app se continúa la sesión, también sin conexión
  useEffect(() => {
    const dejar = sync.current.escuchar()
    const s = almacenLocal.leer(SESION)
    if (s?.token && s.user && !/^#\/?restablecer/.test(window.location.hash)) {
      api.setToken(s.token)
      entrar(s.user, true).then(r => {
        if (r.cancelado) return
        if (r.error) addToast(r.sesion ? 'Tu sesión terminó. Vuelve a entrar.' : r.error, 'error')
        setReanudando(false)
      })
    } else setReanudando(false)
    return dejar
  }, [])

  const confirm = useCallback((msg, title = 'Confirmar acción', okLabel = 'Eliminar', okClass = 'btn-danger') => {
    return new Promise(resolve => {
      setConfirmState({ msg, title, okLabel, okClass, resolve })
    })
  }, [])

  const resolveConfirm = useCallback((result) => {
    setConfirmState(prev => {
      prev?.resolve(result)
      return null
    })
  }, [])

  const logout = useCallback(async () => {
    await sync.current.subir()
    if (sync.current.hayPendientes() && !await confirm('Hay cambios que todavía no se suben a tu cuenta. Si sales ahora, se pierden.', 'Cambios sin guardar', 'Salir de todos modos')) return
    // Los avisos llevan nombres y comentarios: no deben seguir llegando a un dispositivo sin sesión
    await desactivarAvisos().catch(() => {})
    sync.current.cerrar()
    almacenLocal.borrar(SESION)
    api.clearToken()
    // Sin dirección, la próxima sesión abre el módulo inicial elegido
    window.history.replaceState(null, '', window.location.pathname)
    setAuthUser(null)
    datos.current = VACIO
    setTorneoData(VACIO)
  }, [confirm])

  return (
    <AppContext.Provider value={{
      authUser, setAuthUser: actualizarUsuario, esNuevo, reanudando, guardado, sincronizar: () => sync.current.revisar(true),
      tema: temaActivo.id, temaActivo, setTema, setTemaPropio, ajustes, setAjuste, restaurarDatos, guardarResultado, deshacer,
      torneoData, currentTorneo, publicados: sync.current.publicados,
      updateCurrentTorneo, cambiarTorneo, createTorneo, deleteTorneo, renameTorneo, setTorneoActual,
      login, logout,
      addToast, quitarToast,
      confirm,
      toasts,
      confirmState, resolveConfirm,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
