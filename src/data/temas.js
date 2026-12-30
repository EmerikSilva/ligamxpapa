// Los colores de cada tema están en css/temas.css
export const TEMAS = [
  { id: 'cancha',  nombre: 'Cancha',  tipo: 'Claro',  detalle: 'Blanco y verde sobrio' },
  { id: 'cielo',   nombre: 'Cielo',   tipo: 'Claro',  detalle: 'Azul con menú oscuro' },
  { id: 'vino',    nombre: 'Vino',    tipo: 'Claro',  detalle: 'Blanco y guinda' },
  { id: 'grafito', nombre: 'Grafito', tipo: 'Oscuro', detalle: 'Gris neutro' },
  { id: 'marino',  nombre: 'Marino',  tipo: 'Oscuro', detalle: 'Azul profundo' },
  { id: 'bosque',  nombre: 'Bosque',  tipo: 'Oscuro', detalle: 'Verde apagado' },
]
export const TEMA_INICIAL = 'cancha'
export const temaValido = id => (TEMAS.some(t => t.id === id) ? id : TEMA_INICIAL)
