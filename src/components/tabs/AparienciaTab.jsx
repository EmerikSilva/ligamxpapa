import { TEMAS } from '../../data/temas'
import { useApp } from '../../context/AppContext'
import { zonaHoraria } from '../../utils/datetime'

export default function AparienciaTab({ isActive }) {
  const { tema, setTema } = useApp()
  if (!isActive) return null
  return (
    <div id="tab-apariencia">
      <div className="section-header"><h2 className="section-title">Apariencia</h2></div>
      <p className="modulo-intro">Elige un tema. Se guarda en tu cuenta y solo cambia lo que ves tú.</p>
      <div className="temas" role="radiogroup" aria-label="Tema">
        {TEMAS.map(t => (
          <button key={t.id} role="radio" aria-checked={tema === t.id} className={`tema${tema === t.id ? ' activo' : ''}`} onClick={() => setTema(t.id)}>
            {/* data-tema aplica los colores reales del tema a la muestra */}
            <span className="tema-muestra" data-tema={t.id} aria-hidden="true">
              <span className="tema-side"><i /><i /><i /></span>
              <span className="tema-cuerpo"><b /><em /><em /><em /></span>
            </span>
            <span className="tema-texto"><strong>{t.nombre}</strong><small>{t.tipo}. {t.detalle}</small></span>
            {tema === t.id && <span className="tema-uso">En uso</span>}
          </button>
        ))}
      </div>
      <h3 className="modulo-subtitulo">Horarios</h3>
      <p className="modulo-intro">Los partidos se muestran en la zona de tu navegador: {zonaHoraria()}.</p>
    </div>
  )
}
