export default function Segmento({ opciones, valor, onChange, etiqueta }) {
  return (
    <div className="cal-segmento" role="group" aria-label={etiqueta}>
      {opciones.map(([id, texto]) => (
        <button key={id} className={valor === id ? 'activo' : ''} aria-pressed={valor === id} onClick={() => onChange(id)}>{texto}</button>
      ))}
    </div>
  )
}
