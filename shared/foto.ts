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

// JPEG: conserva los segmentos de imagen, exige SOF+SOS+EOI, descarta APP1–APP15 y COM incluso entre scans y trunca tras EOI
export function limpiarJpeg(b: Uint8Array): Uint8Array {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('JPEG dañado')
  const partes: Uint8Array[] = [b.subarray(0, 2)]
  let tieneSof = false
  let tieneSos = false
  let i = 2
  while (i < b.length) {
    if (b[i] !== 0xff) throw new Error('JPEG dañado')
    while (i + 1 < b.length && b[i + 1] === 0xff) i++
    if (i + 1 >= b.length) throw new Error('JPEG dañado')
    const marca = b[i + 1]!
    if (marca === 0xd8) throw new Error('JPEG dañado')
    if (marca === 0xd9) {
      if (!tieneSof || !tieneSos) throw new Error('JPEG sin imagen')
      partes.push(b.subarray(i, i + 2))
      return unir(partes)
    }
    if (marca === 0x01 || (marca >= 0xd0 && marca <= 0xd7)) {
      partes.push(b.subarray(i, i + 2))
      i += 2
      continue
    }
    if (i + 4 > b.length) throw new Error('JPEG dañado')
    const largo = (b[i + 2]! << 8) | b[i + 3]!
    if (largo < 2) throw new Error('JPEG dañado')
    const fin = i + 2 + largo
    if (fin > b.length) throw new Error('JPEG dañado')
    const esSof = marca >= 0xc0 && marca <= 0xcf && marca !== 0xc4 && marca !== 0xc8 && marca !== 0xcc
    if (esSof) {
      if (largo < 8) throw new Error('JPEG dañado')
      tieneSof = true
    }
    if (marca === 0xda) {
      if (!tieneSof) throw new Error('JPEG sin imagen')
      tieneSos = true
      let j = fin
      while (j < b.length) {
        if (b[j] === 0xff) {
          let k = j + 1
          while (k < b.length && b[k] === 0xff) k++
          if (k >= b.length) throw new Error('JPEG incompleto')
          const sig = b[k]!
          if (sig === 0x00 || (sig >= 0xd0 && sig <= 0xd7)) {
            j = k + 1
            continue
          }
          partes.push(b.subarray(i, k - 1))
          i = k - 1
          break
        }
        j++
      }
      if (j >= b.length) throw new Error('JPEG incompleto')
      continue
    }
    const metadato = (marca >= 0xe1 && marca <= 0xef) || marca === 0xfe
    if (!metadato) partes.push(b.subarray(i, fin))
    i = fin
  }
  throw new Error('JPEG sin imagen')
}

const BLOQUES_WEBP = new Set(['VP8X', 'VP8 ', 'VP8L', 'ALPH', 'ANIM', 'ANMF'])

// WebP: solo permite bloques de imagen/animación (descarta EXIF, XMP, ICCP y bloques desconocidos) y apaga banderas de metadatos
export function limpiarWebp(b: Uint8Array): Uint8Array {
  if (b.length < 20) throw new Error('WebP dañado')
  const tamDeclarado = (b[4]! | (b[5]! << 8) | (b[6]! << 16) | (b[7]! << 24)) >>> 0
  const limite = 8 + tamDeclarado
  if (tamDeclarado < 12 || limite > b.length) throw new Error('WebP dañado')
  const partes: Uint8Array[] = []
  let tieneImagen = false
  let i = 12
  while (i + 8 <= limite) {
    const tipo = ascii(b, i, 4)
    const largo = (b[i + 4]! | (b[i + 5]! << 8) | (b[i + 6]! << 16) | (b[i + 7]! << 24)) >>> 0
    const fin = i + 8 + largo + (largo % 2)
    if (fin <= i || fin > limite + 1) throw new Error('WebP dañado')
    if (BLOQUES_WEBP.has(tipo)) {
      if (tipo === 'VP8 ' || tipo === 'VP8L' || tipo === 'ANMF') tieneImagen = true
      const bloque = b.slice(i, Math.min(fin, limite))
      if (tipo === 'VP8X') {
        if (bloque.length < 18) throw new Error('WebP dañado')
        bloque[8] = bloque[8]! & ~0x2c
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
