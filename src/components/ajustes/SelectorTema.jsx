import { TEMAS, esOscuro } from '../../data/temas'
import { useApp } from '../../context/AppContext'

export default function SelectorTema() {
  const { tema, setTema, ajustes } = useApp()
  return [['Claros', false], ['Oscuros', true]].map(([titulo, oscuro]) => (
    <div key={titulo} className="temas-grupo">
      <h4>{titulo}</h4>
      <div className="temas" role="radiogroup" aria-label={`Temas ${titulo.toLowerCase()}`}>
        {TEMAS.filter(t => esOscuro(t.id) === oscuro).map(t => (
          <button key={t.id} role="radio" aria-checked={tema === t.id} className={`tema${tema === t.id ? ' activo' : ''}`} onClick={() => setTema(t.id)}>
            {/* data-tema aplica los colores reales del tema a la muestra */}
            <span className="tema-muestra" data-tema={t.id} data-neon={oscuro && ajustes.neon ? '' : undefined} aria-hidden="true">
              <span className="tema-side"><i /><i /><i /></span>
              <span className="tema-cuerpo"><b /><em /><em /><em /></span>
            </span>
            <span className="tema-texto"><strong>{t.nombre}</strong><small>{tema === t.id ? 'En uso' : t.detalle}</small></span>
          </button>
        ))}
      </div>
    </div>
  ))
}
