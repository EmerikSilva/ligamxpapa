// Los colores de cada tema están en css/temas.css
export const TEMAS = [
  { id: 'cancha',     nombre: 'Cancha',     detalle: 'Blanco y verde sobrio' },
  { id: 'cielo',      nombre: 'Cielo',      detalle: 'Azul con menú oscuro' },
  { id: 'vino',       nombre: 'Vino',       detalle: 'Blanco y guinda' },
  { id: 'grafito',    nombre: 'Grafito',    detalle: 'Gris neutro', oscuro: true },
  { id: 'marino',     nombre: 'Marino',     detalle: 'Azul profundo', oscuro: true },
  { id: 'bosque',     nombre: 'Bosque',     detalle: 'Verde apagado', oscuro: true },
  { id: 'rojo',       nombre: 'Rojo',       detalle: 'Negro con todo en rojo', oscuro: true },
  { id: 'medianoche', nombre: 'Medianoche', detalle: 'Negro puro y violeta', oscuro: true },
]
export const TEMA_INICIAL = 'cancha'
export const temaValido = id => (TEMAS.some(t => t.id === id) ? id : TEMA_INICIAL)
export const esOscuro = id => !!TEMAS.find(t => t.id === id)?.oscuro
