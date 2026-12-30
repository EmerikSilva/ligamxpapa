const tactil = () => matchMedia('(pointer: coarse)').matches

/** Comparte una imagen. Donde no se puede, la descarga. */
export async function compartirImagen(archivo) {
  if (tactil() && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return 'Compartida.' } catch (e) { if (e.name === 'AbortError') return null }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(archivo)
  a.download = archivo.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  return 'Imagen descargada.'
}

/** Abre el menú de compartir del celular o, si no existe, copia el texto. */
export async function compartir(texto) {
  if (navigator.share && tactil()) {
    try { await navigator.share({ text: texto }); return 'Compartido.' } catch (e) { if (e.name === 'AbortError') return null }
  }
  try { await navigator.clipboard.writeText(texto); return 'Copiado.' } catch { return null }
}
