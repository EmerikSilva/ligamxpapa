import { Component, Suspense } from 'react'

/** Aísla cada módulo: si uno falla, el resto de la app sigue funcionando. */
export default class Modulo extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error) { console.error(`[módulo ${this.props.nombre}]`, error) }

  render() {
    if (this.state.error) {
      return !this.props.activo ? null : (
        <div className="modulo-estado">
          <p>No se pudo abrir {this.props.nombre}. Recarga la página para intentarlo de nuevo.</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()}>Recargar</button>
        </div>
      )
    }
    return <Suspense fallback={this.props.activo ? <div className="modulo-estado">Cargando {this.props.nombre}…</div> : null}>{this.props.children}</Suspense>
  }
}
