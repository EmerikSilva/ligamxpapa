/* Funciones que les faltan a navegadores de 2020 y 2021. Se carga antes que el resto de la app. */
function at(n) {
  const i = Math.trunc(n) || 0
  return this[i < 0 ? this.length + i : i]
}
for (const { prototype } of [Array, String]) if (!prototype.at) Object.defineProperty(prototype, 'at', { value: at, writable: true, configurable: true })
if (!Object.hasOwn) Object.defineProperty(Object, 'hasOwn', { value: (o, k) => Object.prototype.hasOwnProperty.call(o, k), writable: true, configurable: true })
