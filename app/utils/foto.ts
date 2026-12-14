import { FOTO, type ObjetoFoto } from '#shared/foto'
import type { Resultado } from '~/composables/useEnvios'

// Achica la foto en el celular antes de mandarla: lado mayor de 1280 px y unos 150 a 250 KB.
// Al redibujarla en un lienzo se pierden el EXIF y la ubicación; el servidor igual vuelve a limpiarla.
export async function achicarFoto(archivo: File): Promise<Blob> {
  const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' })
  const escala = Math.min(1, FOTO.ladoMax / Math.max(imagen.width, imagen.height))
  const lienzo = document.createElement('canvas')
  lienzo.width = Math.round(imagen.width * escala)
  lienzo.height = Math.round(imagen.height * escala)
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
  imagen.close()
  const comoBlob = (tipo: string, calidad: number) =>
    new Promise<Blob | null>((ok) => lienzo.toBlob(ok, tipo, calidad))
  // Safari viejo no sabe hacer WebP: devuelve PNG, y en ese caso se usa JPEG
  for (const calidad of [0.72, 0.6, 0.48]) {
    let b = await comoBlob('image/webp', calidad)
    if (!b || b.type !== 'image/webp') b = await comoBlob('image/jpeg', calidad + 0.05)
    if (b && b.size <= 300_000) return b
    if (calidad === 0.48 && b && b.size <= FOTO.maxBytes) return b
  }
  throw new Error('La foto quedó muy pesada')
}

// Devuelve null si salió bien, o el mensaje para mostrar
export async function subirFoto(objeto: ObjetoFoto, id: number, foto: Blob): Promise<string | null> {
  if (!navigator.onLine) return 'Sin señal, la foto no se pudo mandar. Podés agregarla después desde el aviso.'
  const datos = new FormData()
  datos.append('dispositivo', useDispositivo())
  datos.append('objeto', objeto)
  datos.append('id', String(id))
  datos.append('foto', foto, foto.type === 'image/jpeg' ? 'foto.jpg' : 'foto.webp')
  try {
    await $fetch('/api/fotos', { method: 'POST', body: datos, timeout: 30_000 })
    return null
  } catch (e) {
    return (e as { data?: { statusMessage?: string } }).data?.statusMessage ?? 'No se pudo mandar la foto. Probá de nuevo.'
  }
}

// Después de crear el aviso: manda la foto si había una y devuelve qué decirle a la persona
export async function fotoDespues(objeto: ObjetoFoto, foto: Blob | null, r: Resultado, id: number | undefined): Promise<string | null> {
  if (!foto) return null
  if (r.tipo !== 'enviado' || !id) return 'Sin señal: el reporte quedó guardado, pero la foto no se pudo mandar.'
  return (await subirFoto(objeto, id, foto)) ?? 'Tu foto llegó. Se publica cuando la revise la moderación.'
}

// Mensaje que aparece abajo del mapa unos segundos
export const avisarEnMapa = (texto: string) => (useState<string | null>('aviso').value = texto)
