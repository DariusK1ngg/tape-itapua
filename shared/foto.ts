// Fotos de vecinos: se guardan sin metadatos. Una foto de celular trae en el EXIF la ubicación exacta,
// la fecha y el modelo del teléfono; nada de eso puede llegar al almacenamiento.

export const FOTO = {
  // El celular la achica antes de mandarla; esto es el tope del servidor
  maxBytes: 600_000,
  ladoMax: 1280,
  // Fotos vivas (pendientes o aprobadas) por cada aviso
  porObjeto: 6,
} as const

export const OBJETOS_FOTO = ['ruta', 'hogar', 'ayuda', 'vehiculo'] as const
export type ObjetoFoto = (typeof OBJETOS_FOTO)[number]

export function tipoDeImagen(b: Uint8Array): 'jpeg' | 'webp' | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg'
  if (b.length > 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp'
  return null
}

function ascii(b: Uint8Array, desde: number, largo: number) {
  return String.fromCharCode(...b.subarray(desde, desde + largo))
}

// JPEG: se quedan los segmentos de imagen y se tiran APP1 a APP15 (EXIF, XMP, ICC, etc.) y los comentarios
export function limpiarJpeg(b: Uint8Array): Uint8Array {
  const partes: Uint8Array[] = [b.subarray(0, 2)]
  let i = 2
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) throw new Error('JPEG dañado')
    // Algunos celulares rellenan con 0xFF antes de la marca
    if (b[i + 1] === 0xff) {
      i++
      continue
    }
    const marca = b[i + 1]!
    // Inicio de los datos de imagen: de acá al final va todo
    if (marca === 0xda) {
      partes.push(b.subarray(i))
      return unir(partes)
    }
    const largo = (b[i + 2]! << 8) | b[i + 3]!
    if (largo < 2) throw new Error('JPEG dañado')
    const fin = i + 2 + largo
    if (fin > b.length) throw new Error('JPEG dañado')
    const metadato = (marca >= 0xe1 && marca <= 0xef) || marca === 0xfe
    if (!metadato) partes.push(b.subarray(i, fin))
    i = fin
  }
  throw new Error('JPEG sin imagen')
}

// WebP: se tiran los bloques EXIF y XMP y se apagan sus banderas en el encabezado extendido
export function limpiarWebp(b: Uint8Array): Uint8Array {
  if (b.length < 20) throw new Error('WebP dañado')
  const partes: Uint8Array[] = []
  let tieneImagen = false
  let i = 12
  while (i + 8 <= b.length) {
    const tipo = ascii(b, i, 4)
    const largo = (b[i + 4]! | (b[i + 5]! << 8) | (b[i + 6]! << 16) | (b[i + 7]! << 24)) >>> 0
    const fin = i + 8 + largo + (largo % 2)
    if (fin <= i || fin > b.length + 1) throw new Error('WebP dañado')
    if (tipo !== 'EXIF' && tipo !== 'XMP ') {
      if (tipo === 'VP8 ' || tipo === 'VP8L') tieneImagen = true
      const bloque = b.slice(i, Math.min(fin, b.length))
      if (tipo === 'VP8X') {
        if (bloque.length < 18) throw new Error('WebP dañado')
        bloque[8] = bloque[8]! & ~0x0c
      }
      partes.push(bloque)
    }
    i = fin
  }
  if (!tieneImagen || !partes.length) throw new Error('WebP sin imagen')
  const cuerpo = unir(partes)
  const salida = new Uint8Array(12 + cuerpo.length)
  salida.set(b.subarray(0, 12))
  salida.set(cuerpo, 12)
  const tam = salida.length - 8
  salida[4] = tam & 0xff
  salida[5] = (tam >> 8) & 0xff
  salida[6] = (tam >> 16) & 0xff
  salida[7] = (tam >> 24) & 0xff
  return salida
}

function unir(partes: Uint8Array[]) {
  const total = partes.reduce((s, p) => s + p.length, 0)
  const salida = new Uint8Array(total)
  let i = 0
  for (const p of partes) {
    salida.set(p, i)
    i += p.length
  }
  return salida
}
