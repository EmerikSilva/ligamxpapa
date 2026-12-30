import { useState } from 'react'
import { TEMA_PROPIO_INICIAL, TEMAS, temaResuelto } from '../../data/temas'
import { getTeamById } from '../../data/teams'
import { codigoDeTema, crearTema, temaDeCodigo } from '../../utils/color'
import { compartir } from '../../utils/compartir'
import { useApp } from '../../context/AppContext'

function Muestra({ id, vars, neon }) {
  // data-tema aplica los colores reales del tema a la muestra
  return (
    <span className="tema-muestra" data-tema={id} data-neon={neon ? '' : undefined} style={vars} aria-hidden="true">
      <span className="tema-side"><i /><i /><i /></span>
      <span className="tema-cuerpo"><b /><em /><em /><em /></span>
    </span>
  )
}

function Tema({ id, nombre, detalle, vars, neon, onElegir }) {
  const { tema } = useApp()
  return (
    <button role="radio" aria-checked={tema === id} className={`tema${tema === id ? ' activo' : ''}`} onClick={onElegir}>
      <Muestra id={id} vars={vars} neon={neon} />
      <span className="tema-texto"><strong>{nombre}</strong><small>{tema === id ? 'En uso' : detalle}</small></span>
    </button>
  )
}

export default function SelectorTema() {
  const { tema, setTema, setTemaPropio, ajustes, setAjuste, torneoData, addToast } = useApp()
  const [creando, setCreando] = useState(false)
  const equipo = getTeamById(ajustes.equipo)
  const propio = torneoData.temaPropio
  return (
    <>
      <div className="temas-grupo">
        <h4>A tu medida</h4>
        <div className="temas" role="radiogroup" aria-label="Temas a tu medida">
          {equipo && <Tema id="equipo" nombre={equipo.name} detalle="Los colores de tu equipo" vars={temaResuelto('equipo', ajustes).vars} onElegir={() => setTema('equipo')} />}
          {propio && <Tema id="propio" nombre="Mi tema" detalle="Creado por ti" vars={crearTema(propio).vars} onElegir={() => setTema('propio')} />}
        </div>
        {!equipo && <p className="cal-vacio">Elige tu equipo, más abajo, para usar sus colores.</p>}
        {tema === 'equipo' && equipo && (
          <label className="ajuste"><span><strong>Versión oscura</strong></span>
            <span className="form-toggle"><input type="checkbox" role="switch" checked={ajustes.equipoOscuro} onChange={e => setAjuste('equipoOscuro', e.target.checked)} /><span className="toggle-track"><span className="toggle-thumb" /></span></span></label>
        )}
        <button className="btn btn-sm btn-secondary" aria-expanded={creando} onClick={() => setCreando(!creando)}>{creando ? 'Cerrar creador' : propio ? 'Editar mi tema' : 'Crear mi tema'}</button>
        {creando && <Creador inicial={propio || TEMA_PROPIO_INICIAL} onUsar={c => { setTemaPropio(c); addToast('Tema aplicado.') }} />}
      </div>
      {[['Claros', false], ['Oscuros', true]].map(([titulo, oscuro]) => (
        <div key={titulo} className="temas-grupo">
          <h4>{titulo}</h4>
          <div className="temas" role="radiogroup" aria-label={`Temas ${titulo.toLowerCase()}`}>
            {TEMAS.filter(t => !!t.oscuro === oscuro).map(t => <Tema key={t.id} {...t} neon={oscuro && ajustes.neon} onElegir={() => setTema(t.id)} />)}
          </div>
        </div>
      ))}
    </>
  )
}

function Creador({ inicial, onUsar }) {
  const { addToast } = useApp()
  const [c, setC] = useState(inicial)
  const [codigo, setCodigo] = useState('')
  function usarCodigo() {
    const t = temaDeCodigo(codigo)
    if (t) { setC(t); setCodigo('') } else addToast('Ese código no es válido. Debe verse como EME-F4F1EA-2F6F8F-22333D.', 'error')
  }
  async function enviar() {
    const r = await compartir(codigoDeTema(c))
    if (r) addToast(`${r} ${codigoDeTema(c)}`)
  }
  return (
    <div className="creador">
      <div className="creador-colores">
        {[['fondo', 'Fondo'], ['acento', 'Color principal'], ['menu', 'Menú']].map(([k, t]) => <label key={k}><input type="color" value={c[k]} onChange={e => setC({ ...c, [k]: e.target.value })} />{t}</label>)}
      </div>
      <Muestra id="previa" vars={crearTema(c).vars} />
      <p className="cal-vacio">Los textos se ajustan solos para que siempre se puedan leer. Con un fondo oscuro también puedes usar el modo neón.</p>
      <div className="ajuste-botones inicio-izq">
        <button className="btn btn-sm btn-primary" onClick={() => onUsar(c)}>Usar este tema</button>
        <button className="btn btn-sm btn-secondary" onClick={enviar}>Compartir código</button>
      </div>
      <div className="input-row">
        <input className="form-input form-input-sm" placeholder="Pega el código de un tema" aria-label="Código de un tema" value={codigo} onChange={e => setCodigo(e.target.value)} />
        <button className="btn btn-sm btn-secondary" onClick={usarCodigo}>Cargar</button>
      </div>
    </div>
  )
}
