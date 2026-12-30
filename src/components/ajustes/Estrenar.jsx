import { useEffect, useState } from 'react'
import { Avisos, Instalar } from './Conexiones'
import { avisosActivos } from '../../utils/avisos'
import { instalada } from '../../utils/instalar'
import { almacenLocal } from '../../api/sync'

const LLAVE = 'lmx-estrenar' // por dispositivo: cada uno se instala aparte

/** Invitación en Inicio para instalar la app y activar los avisos. Desaparece al terminar o al cerrarla. */
export default function Estrenar() {
  const [falta, setFalta] = useState(null)
  useEffect(() => {
    if (almacenLocal.leer(LLAVE)) return
    avisosActivos().catch(() => false).then(a => setFalta({ avisos: !a, instalar: !instalada() }))
  }, [])
  if (!falta || (!falta.avisos && !falta.instalar)) return null
  return (
    <section className="panel estrenar">
      <h3>Lleva la app contigo</h3>
      {falta.instalar && <Instalar />}
      {falta.avisos && <Avisos breve />}
      <button className="btn btn-sm btn-ghost" onClick={() => { almacenLocal.escribir(LLAVE, 1); setFalta(null) }}>Ocultar</button>
    </section>
  )
}
