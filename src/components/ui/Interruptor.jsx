import { useApp } from '../../context/AppContext'

/** Ajuste de encendido y apagado. */
export default function Interruptor({ clave, titulo, detalle, disabled }) {
  const { ajustes, setAjuste } = useApp()
  return (
    <label className={`ajuste${disabled ? ' inactivo' : ''}`}>
      <span><strong>{titulo}</strong>{detalle && <small>{detalle}</small>}</span>
      <span className="form-toggle">
        <input type="checkbox" role="switch" checked={!disabled && ajustes[clave]} disabled={disabled} onChange={e => setAjuste(clave, e.target.checked)} />
        <span className="toggle-track"><span className="toggle-thumb" /></span>
      </span>
    </label>
  )
}
