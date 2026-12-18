import { describe, expect, it } from 'vitest'
import { limpiarJpeg, limpiarWebp, tipoDeImagen } from '#shared/foto'
import { fotoSchema } from '#shared/esquemas'

const seg = (marca: number, datos: number[]) => [0xff, marca, ((datos.length + 2) >> 8) & 0xff, (datos.length + 2) & 0xff, ...datos]
const texto = (s: string) => [...s].map((c) => c.charCodeAt(0))
const contiene = (b: Uint8Array, s: string) => Buffer.from(b).includes(Buffer.from(s))

// JPEG mínimo: SOI, APP0 (JFIF), APP1 (EXIF con GPS), comentario, tabla, SOS con datos y EOI
const jpeg = new Uint8Array([
  0xff, 0xd8,
  ...seg(0xe0, texto('JFIF\0')),
  ...seg(0xe1, texto('Exif\0\0GPS-27.2894,-55.8232')),
  ...seg(0xfe, texto('Samsung SM-A515')),
  ...seg(0xdb, [0, 1, 2, 3]),
  0xff, 0xda, 0x00, 0x04, 0x01, 0x02, 0x11, 0x22, 0x33, 0xff, 0xd9,
])

function bloque(tipo: string, datos: number[]) {
  const n = datos.length
  return [...texto(tipo), n & 0xff, (n >> 8) & 0xff, 0, 0, ...datos, ...(n % 2 ? [0] : [])]
}
function webp(bloques: number[][]) {
  const cuerpo = [...texto('WEBP'), ...bloques.flat()]
  const n = cuerpo.length
  return new Uint8Array([...texto('RIFF'), n & 0xff, (n >> 8) & 0xff, 0, 0, ...cuerpo])
}

describe('fotos sin metadatos', () => {
  it('reconoce JPEG y WebP y rechaza otra cosa', () => {
    expect(tipoDeImagen(jpeg)).toBe('jpeg')
    expect(tipoDeImagen(webp([bloque('VP8 ', [1, 2, 3, 4])]))).toBe('webp')
    expect(tipoDeImagen(new Uint8Array(texto('<svg onload=alert(1)>')))).toBeNull()
  })

  it('al JPEG le saca el EXIF con la ubicación y el comentario, y deja la imagen', () => {
    const limpio = limpiarJpeg(jpeg)
    expect(contiene(limpio, 'GPS')).toBe(false)
    expect(contiene(limpio, 'Samsung')).toBe(false)
    expect(contiene(limpio, 'JFIF')).toBe(true)
    expect([...limpio.slice(-5)]).toEqual([0x11, 0x22, 0x33, 0xff, 0xd9])
  })

  it('al WebP le saca EXIF y XMP, apaga sus banderas y corrige el tamaño', () => {
    const original = webp([
      bloque('VP8X', [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      bloque('VP8 ', [9, 9, 9, 9]),
      bloque('EXIF', texto('GPS-27.28,-55.82')),
      bloque('XMP ', texto('<x:xmpmeta/>')),
    ])
    const limpio = limpiarWebp(original)
    expect(contiene(limpio, 'GPS')).toBe(false)
    expect(contiene(limpio, 'xmpmeta')).toBe(false)
    expect(limpio[20]! & 0x0c).toBe(0)
    const tam = limpio[4]! | (limpio[5]! << 8) | (limpio[6]! << 16)
    expect(tam).toBe(limpio.length - 8)
  })

  it('un JPEG cortado o con segmento inválido no se acepta', () => {
    expect(() => limpiarJpeg(jpeg.slice(0, 12))).toThrow()
    const jpegLargoCero = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x00, 0xff, 0xda, 0x00, 0x02, 0xff, 0xd9])
    expect(() => limpiarJpeg(jpegLargoCero)).toThrow()
  })

  it('un WebP con tamaño negativo/desbordado o sin imagen se rechaza sin colgarse', () => {
    // 0xFFFFFFF8 como int32 con signo era -8 y causaba bucle infinito
    const webpMalicioso = new Uint8Array([
      ...texto('RIFF'), 12, 0, 0, 0, ...texto('WEBP'),
      ...texto('VP8 '), 0xf8, 0xff, 0xff, 0xff,
    ])
    expect(() => limpiarWebp(webpMalicioso)).toThrow()
    expect(() => limpiarWebp(webp([bloque('EXIF', texto('solo exif'))]))).toThrow()
  })

  it('los datos de la foto llegan como texto y se validan', () => {
    expect(fotoSchema.safeParse({ dispositivo: 'abcdefghijklmnop', objeto: 'ruta', id: '12' }).success).toBe(true)
    expect(fotoSchema.safeParse({ dispositivo: 'abcdefghijklmnop', objeto: 'riesgo', id: '12' }).success).toBe(false)
    expect(fotoSchema.safeParse({ dispositivo: 'abcdefghijklmnop', objeto: 'hogar', id: '-3' }).success).toBe(false)
  })
})
