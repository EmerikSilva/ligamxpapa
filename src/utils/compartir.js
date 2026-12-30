/** Entrega un archivo como descarga. */
export function descargarArchivo(archivo, nombre) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(archivo), download: nombre })
  document.body.append(a) // algunos navegadores ignoran un enlace que no está en la página
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000) // en iPhone la descarga pide confirmación
}

function copiarSinPermiso(texto) {
  const t = Object.assign(document.createElement('textarea'), { value: texto, readOnly: true })
  t.style.cssText = 'position:fixed;top:0;opacity:0'
  document.body.append(t)
  t.select()
  t.setSelectionRange(0, texto.length)
  let copiado = false
  try { copiado = document.execCommand('copy') } catch { /* no disponible */ }
  t.remove()
  return copiado
}

export async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true } catch { return copiarSinPermiso(texto) }
}

const tactil = () => matchMedia('(pointer: coarse)').matches

/** Comparte una imagen. Donde no se puede, la descarga. */
export async function compartirImagen(archivo) {
  if (tactil() && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return 'Compartida.' } catch (e) { if (e.name === 'AbortError') return null }
  }
  descargarArchivo(archivo, archivo.name)
  return 'Imagen descargada.'
}

/** Abre el menú de compartir del celular o, si no existe, copia el texto. */
export async function compartir(texto) {
  if (navigator.share && tactil()) {
    try { await navigator.share({ text: texto }); return 'Compartido.' } catch (e) { if (e.name === 'AbortError') return null }
  }
  return (await copiar(texto)) ? 'Copiado.' : null
}
