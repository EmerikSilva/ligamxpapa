import { useCallback, useEffect, useRef, useState } from 'react'
import { pedirGrupos } from '../api/client'
import { CLAUSURA_2027_ID, esClausura2027 } from '../data/clausura2027'
import { paraEnviar } from '../utils/quiniela'

/** Id con el que los grupos conocen un torneo de esta cuenta. */
export const idComun = t => (t ? (esClausura2027(t) ? CLAUSURA_2027_ID : t.id) : null)

/** Envía los pronósticos de un torneo a los grupos. Repetirlo no hace daño: gana el más reciente. */
export async function enviarPronosticos(torneo) {
  const pr = paraEnviar(torneo)
  return Object.keys(pr).length ? pedirGrupos('pronosticar', { torneo: idComun(torneo), pr }) : {}
}

/**
 * Mantiene al día los pronósticos en los grupos mientras se usa el módulo.
 * estado: null (sin grupos) | 'enviando' | 'enviado' | 'cerrado' | 'error'
 */
export function useQuiniela(torneo, activo) {
  const [estado, setEstado] = useState(null)
  const [grupos, setGrupos] = useState([])
  const pendientes = useRef({}), destino = useRef(null), reloj = useRef(null), actual = useRef(torneo)
  const hay = useRef(null), volando = useRef(0) // hay: null mientras no se sabe si tiene grupos
  actual.current = torneo
  const id = idComun(torneo)

  const enviar = useCallback(async () => {
    clearTimeout(reloj.current)
    reloj.current = null
    const pr = pendientes.current, para = destino.current
    if (!Object.keys(pr).length) return
    pendientes.current = {}
    volando.current++
    const r = await pedirGrupos('pronosticar', { torneo: para, pr })
    volando.current--
    if (para !== destino.current) return // ya se está en otro torneo
    if (r.error) pendientes.current = { ...pr, ...pendientes.current } // se reintenta con el siguiente cambio
    if (!reloj.current && !volando.current) setEstado(r.error ? 'error' : r.cerrados ? 'cerrado' : 'enviado')
  }, [])

  useEffect(() => {
    if (!activo || !id) return
    let vivo = true
    destino.current = id
    hay.current = null
    setEstado(null); setGrupos([])
    pedirGrupos('lista').then(async r => {
      const mios = (r.grupos || []).filter(g => g.torneo === id)
      if (!vivo || r.error) return
      hay.current = mios.length > 0
      if (!hay.current) { pendientes.current = {}; return }
      setGrupos(mios)
      const e = await enviarPronosticos(actual.current)
      if (!vivo || reloj.current || volando.current) return
      // Lo que se escribió mientras cargaban los grupos
      if (Object.keys(pendientes.current).length) { setEstado('enviando'); enviar() } else setEstado(e.error ? 'error' : 'enviado')
    })
    return () => { vivo = false; enviar(); destino.current = null }
  }, [activo, id])

  const cambiar = useCallback((clave, x) => {
    if (hay.current === false) return
    pendientes.current[clave] = x
    if (!hay.current) return
    setEstado('enviando')
    clearTimeout(reloj.current)
    reloj.current = setTimeout(enviar, 900)
  }, [enviar])

  return { estado, grupos, cambiar }
}
