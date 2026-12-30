import { dificultad } from '../../utils/proyeccion'

/** Qué tan difícil es un rival según su lugar en la tabla y quién recibe. No aparece hasta que haya resultados. */
export default function Dificultad({ tabla, p, equipo }) {
  const enCasa = p.localId === equipo
  if (!tabla || (!enCasa && p.visitanteId !== equipo)) return null
  const d = dificultad(tabla, enCasa ? p.visitanteId : p.localId, enCasa)
  return d && <span className={`dificultad ${d.nivel}`} title={`Rival en el lugar ${d.pos}, ${enCasa ? 'en casa' : 'de visita'}`}>{d.texto}</span>
}
