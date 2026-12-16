import { describe, expect, it } from 'vitest'
import { hogarSchema, pidePeligro, rapidoSchema, rutaSchema, votoRutaSchema } from '#shared/esquemas'

const dispositivo = '3f2b9c1e-7a4d-4e8b-9c2a-1b2c3d4e5f60'
const encarnacion = { lat: -27.33, lng: -55.87 }

describe('hogarSchema', () => {
  const base = { dispositivo, ...encarnacion, luz: true, agua: 'si', aguaCasa: 'no', senal: 'buena', operadora: 'Tigo' }

  it('acepta un reporte completo', () => {
    expect(hogarSchema.safeParse(base).success).toBe(true)
  })

  it('pide desde cuándo si no hay luz', () => {
    expect(hogarSchema.safeParse({ ...base, luz: false }).success).toBe(false)
    expect(hogarSchema.safeParse({ ...base, luz: false, luzDesde: 'ayer' }).success).toBe(true)
  })

  it('rechaza puntos fuera de Itapúa', () => {
    expect(hogarSchema.safeParse({ ...base, lat: -25.3, lng: -57.6 }).success).toBe(false)
  })

  it('limita el comentario a 140 caracteres y quita espacios', () => {
    expect(hogarSchema.safeParse({ ...base, comentario: 'a'.repeat(141) }).success).toBe(false)
    const r = hogarSchema.parse({ ...base, comentario: '   ' })
    expect(r.comentario).toBeUndefined()
  })

  it('acepta un teléfono sin comentario y rechaza uno mal escrito', () => {
    expect(hogarSchema.parse({ ...base, telefono: '+595 981 123 456' }).telefono).toBe('0981123456')
    expect(hogarSchema.safeParse({ ...base, telefono: '12345' }).success).toBe(false)
  })

  it('rechaza operadoras y valores inventados', () => {
    expect(hogarSchema.safeParse({ ...base, operadora: 'Vox' }).success).toBe(false)
    expect(hogarSchema.safeParse({ ...base, agua: 'mucha' }).success).toBe(false)
  })

  it('rechaza el campo trampa con contenido', () => {
    expect(hogarSchema.safeParse({ ...base, web: 'http://spam' }).success).toBe(false)
  })

  it('rechaza identificadores de dispositivo raros', () => {
    expect(hogarSchema.safeParse({ ...base, dispositivo: "x'; drop table--" }).success).toBe(false)
  })
})

describe('rutaSchema y votos', () => {
  it('acepta todos los tipos', () => {
    for (const tipo of ['agua', 'cortado', 'puente', 'arbol', 'tierra', 'choque']) {
      expect(rutaSchema.safeParse({ dispositivo, ...encarnacion, tipo }).success).toBe(true)
    }
    expect(rutaSchema.safeParse({ dispositivo, ...encarnacion, tipo: 'libre' }).success).toBe(false)
  })

  it('solo acepta sigue o libre', () => {
    expect(votoRutaSchema.safeParse({ dispositivo, voto: 'sigue' }).success).toBe(true)
    expect(votoRutaSchema.safeParse({ dispositivo, voto: 'pasable' }).success).toBe(false)
  })

  it('actualización rápida', () => {
    expect(rapidoSchema.safeParse({ dispositivo, cambio: 'volvio_luz' }).success).toBe(true)
    expect(rapidoSchema.safeParse({ dispositivo, cambio: 'otro' }).success).toBe(false)
  })
})

describe('pidePeligro', () => {
  it('detecta pedidos de rescate con o sin tildes', () => {
    expect(pidePeligro('Hay gente ATRAPADA en el techo')).toBe(true)
    expect(pidePeligro('se está ahogando un vecino')).toBe(true)
    expect(pidePeligro('un herido en la esquina')).toBe(true)
  })

  it('no salta con comentarios comunes', () => {
    expect(pidePeligro('el agua llegó a la vereda')).toBe(false)
    expect(pidePeligro(undefined)).toBe(false)
  })
})
