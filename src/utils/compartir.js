/** Abre el menú de compartir del celular o, si no existe, copia el texto. */
export async function compartir(texto) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ text: texto }); return 'Compartido.' } catch (e) { if (e.name === 'AbortError') return null }
  }
  try { await navigator.clipboard.writeText(texto); return 'Copiado.' } catch { return null }
}
