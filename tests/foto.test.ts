import { describe, expect, it } from 'vitest'
import { limpiarJpeg, limpiarWebp, tipoDeImagen } from '#shared/foto'
import { fotoSchema } from '#shared/esquemas'

const seg = (marca: number, datos: number[]) => [0xff, marca, ((datos.length + 2) >> 8) & 0xff, (datos.length + 2) & 0xff, ...datos]
const texto = (s: string) => [...s].map((c) => c.charCodeAt(0))
const contiene = (b: Uint8Array, s: string) => Buffer.from(b).includes(Buffer.from(s))

// JPEG mínimo: SOI, APP0 (JFIF), APP1 (EXIF con GPS), comentario, DQT, SOF0, SOS con datos y EOI
const sof0 = seg(0xc0, [8, 0, 1, 0, 1, 1, 1, 0x11, 0])
const jpeg = new Uint8Array([
  0xff, 0xd8,
  ...seg(0xe0, texto('JFIF\0')),
  ...seg(0xe1, texto('Exif\0\0GPS-27.2894,-55.8232')),
  ...seg(0xfe, texto('Samsung SM-A515')),
  ...seg(0xdb, [0, 1, 2, 3]),
  ...sof0,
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

  it('al JPEG le trunca datos después de EOI, limpia metadatos entre scans y rechaza sin SOF', () => {
    const conCola = new Uint8Array([...jpeg, ...texto('<script>alert(1)</script>ExifGPS')])
    const limpioCola = limpiarJpeg(conCola)
    expect(contiene(limpioCola, 'script')).toBe(false)
    expect(contiene(limpioCola, 'ExifGPS')).toBe(false)
    expect([...limpioCola.slice(-2)]).toEqual([0xff, 0xd9])

    const progresivo = new Uint8Array([
      0xff, 0xd8,
      ...sof0,
      0xff, 0xda, 0x00, 0x04, 0x01, 0x02, 0x11, 0xff, 0x00, 0x22,
      ...seg(0xe1, texto('Exif-tardio-GPS')),
      ...seg(0xfe, texto('COM-tardio')),
      0xff, 0xda, 0x00, 0x04, 0x01, 0x02, 0x33, 0x44,
      0xff, 0xd9,
    ])
    const limpioProg = limpiarJpeg(progresivo)
    expect(contiene(limpioProg, 'Exif-tardio')).toBe(false)
    expect(contiene(limpioProg, 'COM-tardio')).toBe(false)
    expect([...limpioProg.slice(-2)]).toEqual([0xff, 0xd9])

    const sinSof = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x04, 0x01, 0x02, 0xaa, 0xff, 0xd9])
    expect(() => limpiarJpeg(sinSof)).toThrow()
  })

  it('al WebP le saca ICCP y bloques desconocidos además de EXIF y XMP', () => {
    const original = webp([
      bloque('VP8X', [0x2c, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
      bloque('ICCP', texto('DisplayP3-Apple')),
      bloque('JUNK', texto('payload-oculto')),
      bloque('VP8 ', [9, 9, 9, 9]),
    ])
    const limpio = limpiarWebp(original)
    expect(contiene(limpio, 'DisplayP3')).toBe(false)
    expect(contiene(limpio, 'payload-oculto')).toBe(false)
    expect(limpio[20]! & 0x2c).toBe(0)
  })

  it('los datos de la foto llegan como texto y se validan', () => {
    expect(fotoSchema.safeParse({ dispositivo: 'abcdefghijklmnop', objeto: 'ruta', id: '12' }).success).toBe(true)
    expect(fotoSchema.safeParse({ dispositivo: 'abcdefghijklmnop', objeto: 'riesgo', id: '12' }).success).toBe(false)
    expect(fotoSchema.safeParse({ dispositivo: 'abcdefghijklmnop', objeto: 'hogar', id: '-3' }).success).toBe(false)
  })
})
