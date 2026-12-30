import { useEffect, useState } from 'react'
import { simular } from '../utils/proyeccion'

let guardada = null // la misma simulación sirve para Inicio, Simulador y la ficha
/** Calcula fuera del render para no trabar la pantalla. Devuelve null mientras tanto. */
export function useSimulacion(torneo, equipo, activo = true) {
  const jornadas = torneo?.jornadas
  const vale = s => s && s.jornadas === jornadas && s.equipo === equipo
  const [, avisar] = useState(0)
  useEffect(() => {
    if (!activo || !jornadas?.length || vale(guardada)) return
    const t = setTimeout(() => { guardada = { jornadas, equipo, datos: simular(torneo, { equipo }) }; avisar(n => n + 1) }, 30)
    return () => clearTimeout(t)
  }, [jornadas, equipo, activo])
  return vale(guardada) ? guardada.datos : null
}
