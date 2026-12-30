import { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react'
import * as api from '../api/client'
import { initialLiguilla, ensureLiguillaFields } from '../utils/liguilla'
import { agregarClausura2027 } from '../data/clausura2027'
import { esOscuro, temaValido } from '../data/temas'
import { AJUSTES_INICIALES } from '../data/ajustes'
import { usarReloj12 } from '../utils/datetime'

const AppContext = createContext(null)

function patchTorneoData(data) {
  if (!data) return { torneoActualId: null, torneos: [] }
  return agregarClausura2027({
    ...data,
    torneos: (data.torneos || []).map(ensureLiguillaFields),
  })
}

function aplicarPreferencias(tema, a) {
  const html = document.documentElement
  html.dataset.tema = tema
  html.dataset.texto = a.texto
  html.toggleAttribute('data-neon', a.neon && esOscuro(tema))
  html.toggleAttribute('data-compacto', a.compacto)
  html.toggleAttribute('data-quieto', !a.animaciones)
  usarReloj12(a.hora12)
}

export function AppProvider({ children }) {
  const [authUser, setAuthUser] = useState(null)
  const [torneoData, setTorneoData] = useState({ torneoActualId: null, torneos: [] })
  const [esNuevo, setEsNuevo] = useState(false)
  const [toasts, setToasts] = useState([])
  const [confirmState, setConfirmState] = useState(null)
  // Solo se guarda si los datos del servidor cargaron bien: evita sobrescribirlos con una lista vacía
  const datosCargados = useRef(false)

  const currentTorneo = useMemo(
    () => torneoData.torneos.find(t => t.id === torneoData.torneoActualId) || torneoData.torneos[0] || null,
    [torneoData]
  )

  const persistData = useCallback((data) => {
    if (!datosCargados.current) return
    api.saveData(data).catch(() => {})
  }, [])

  const updateCurrentTorneo = useCallback((torneo) => {
    setTorneoData(prev => {
      const torneos = prev.torneos.map(t => t.id === torneo.id ? torneo : t)
      const next = { ...prev, torneos }
      persistData(next)
      return next
    })
  }, [persistData])

  const createTorneo = useCallback((nombre) => {
    const torneo = {
      id: `t${Date.now()}`,
      nombre: nombre.trim(),
      season: nombre.trim(),
      jornadas: [],
      liguilla: initialLiguilla(),
      _nj: 1, _np: 1,
    }
    setTorneoData(prev => {
      const torneos = [...prev.torneos, torneo]
      const torneoActualId = prev.torneoActualId || torneo.id
      const next = { ...prev, torneoActualId, torneos }
      persistData(next)
      return next
    })
    return torneo
  }, [persistData])

  const deleteTorneo = useCallback((tid) => {
    setTorneoData(prev => {
      const torneos = prev.torneos.filter(t => t.id !== tid)
      const torneoActualId = prev.torneoActualId === tid ? (torneos[0]?.id || null) : prev.torneoActualId
      const next = { ...prev, torneoActualId, torneos }
      persistData(next)
      return next
    })
  }, [persistData])

  const renameTorneo = useCallback((tid, nombre) => {
    setTorneoData(prev => {
      const torneos = prev.torneos.map(t => t.id === tid ? { ...t, nombre, season: nombre } : t)
      const next = { ...prev, torneos }
      persistData(next)
      return next
    })
  }, [persistData])

  const setTorneoActual = useCallback((tid) => {
    setTorneoData(prev => {
      const next = { ...prev, torneoActualId: tid }
      persistData(next)
      return next
    })
  }, [persistData])

  const addToast = useCallback((msg, type = 'success') => {
    const id = Date.now() + Math.random()
    setToasts(prev => [...prev, { id, msg, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000)
  }, [])

  const tema = temaValido(torneoData.tema)
  const ajustes = useMemo(() => ({ ...AJUSTES_INICIALES, ...torneoData.ajustes }), [torneoData.ajustes])
  // Se aplica durante el render, no en un efecto: la gráfica lee los colores ya cambiados
  aplicarPreferencias(tema, ajustes)

  const guardarCampo = useCallback((cambio) => {
    setTorneoData(prev => {
      const next = { ...prev, ...cambio(prev) }
      persistData(next)
      return next
    })
  }, [persistData])
  const setTema = useCallback(id => guardarCampo(() => ({ tema: id })), [guardarCampo])
  const setAjuste = useCallback((clave, valor) => guardarCampo(prev => ({ ajustes: { ...prev.ajustes, [clave]: valor } })), [guardarCampo])
  const restaurarDatos = useCallback(data => guardarCampo(() => patchTorneoData(data)), [guardarCampo])

  const guardarResultado = useCallback((jornadaId, partidoId, update) => {
    if (!update || !currentTorneo) return
    updateCurrentTorneo({
      ...currentTorneo,
      jornadas: currentTorneo.jornadas.map(j => String(j.id) !== String(jornadaId) ? j : {
        ...j, partidos: j.partidos.map(p => String(p.id) === String(partidoId) ? { ...p, ...update } : p),
      }),
    })
  }, [currentTorneo, updateCurrentTorneo])

  const login = useCallback(async (user) => {
    datosCargados.current = false
    const data = await api.loadData()
    datosCargados.current = !!data
    if (!data) addToast('No se pudieron cargar tus datos. Vuelve a iniciar sesión; los cambios no se guardarán.', 'error')
    const patched = patchTorneoData(data)
    setTorneoData(patched)
    setEsNuevo(!!data && !data.torneos?.length)
    setAuthUser(user)
    return patched
  }, [addToast])

  const logout = useCallback(() => {
    api.clearToken()
    // Sin dirección, la próxima sesión abre el módulo inicial elegido
    window.history.replaceState(null, '', window.location.pathname)
    datosCargados.current = false
    setAuthUser(null)
    setTorneoData({ torneoActualId: null, torneos: [] })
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

  return (
    <AppContext.Provider value={{
      authUser, setAuthUser, esNuevo,
      tema, setTema, ajustes, setAjuste, restaurarDatos, guardarResultado,
      torneoData, currentTorneo,
      updateCurrentTorneo, createTorneo, deleteTorneo, renameTorneo, setTorneoActual,
      login, logout,
      addToast,
      confirm,
      toasts,
      confirmState, resolveConfirm,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)
