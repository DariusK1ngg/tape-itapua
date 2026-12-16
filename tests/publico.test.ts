import { describe, expect, it } from 'vitest'
import { hogarPublico, rutaPublica, vehiculoPublico } from '../server/utils/publico'

const fila = {
  id: 7,
  creado: new Date('2026-12-14T18:00:00Z'),
  dispositivo: 'secreto-dispositivo-123456',
  ipHash: 'hash-de-ip',
  lat: -27.336789,
  lng: -55.866123,
  distritoId: '0701',
  barrioId: '07011042',
  luz: false,
  luzDesde: 'hoy',
  agua: 'no' as const,
  aguaCasa: 'adentro' as const,
  senal: 'sin' as const,
  operadora: 'Tigo' as const,
  comentario: 'Mi número es 0981 123 456',
  comentarioEstado: 'pendiente' as const,
  telefono: null,
  contacto: null,
  origen: 'formulario',
  oculto: false,
}

describe('datos públicos de hogares', () => {
  const p = hogarPublico(fila)
  const json = JSON.stringify(p)

  it('no incluye dispositivo, IP ni el comentario sin aprobar', () => {
    expect(json).not.toContain('secreto-dispositivo')
    expect(json).not.toContain('hash-de-ip')
    expect(json).not.toContain('0981')
    expect(p).not.toHaveProperty('comentario')
  })

  it('redondea la ubicación', () => {
    expect(p.lat).toBe(-27.337)
    expect(p.lng).toBe(-55.866)
  })

  it('muestra solo el comentario aprobado que se le pasa', () => {
    const conComentario = hogarPublico(fila, { texto: 'El camino está intransitable', contacto: null })
    expect(conComentario.comentario).toBe('El camino está intransitable')
    expect(JSON.stringify(conComentario)).not.toContain('0981')
  })
})

describe('hogar con teléfono de contacto', () => {
  const conTelefono = { ...fila, telefono: '0981555444', contacto: 'whatsapp' as const }

  it('sin comentario aprobado no dice que hay teléfono', () => {
    const p = hogarPublico(conTelefono)
    expect(p).not.toHaveProperty('contacto')
    expect(JSON.stringify(p)).not.toContain('555')
  })

  it('aprobado, dice cómo contactar pero no muestra el número', () => {
    const p = hogarPublico(conTelefono, { texto: 'Necesitamos agua', contacto: 'whatsapp' })
    expect(p.contacto).toBe('whatsapp')
    expect(p).not.toHaveProperty('telefono')
    expect(JSON.stringify(p)).not.toContain('555')
  })
})

describe('hogar con teléfono y sin comentario', () => {
  it('aprobado, muestra el contacto y ningún comentario', () => {
    const p = hogarPublico({ ...fila, comentario: null, telefono: '0981555444', contacto: 'llamada' as const }, { texto: null, contacto: 'llamada' })
    expect(p.contacto).toBe('llamada')
    expect(p).not.toHaveProperty('comentario')
    expect(JSON.stringify(p)).not.toContain('555')
  })
})

describe('datos públicos de rutas', () => {
  it('no incluye dispositivo ni IP', () => {
    const r = rutaPublica({
      id: 1, creado: new Date(), actualizado: new Date(), vence: new Date(), dispositivo: 'secreto-dispositivo-123456', ipHash: 'hash-de-ip',
      tipo: 'agua', lat: -27.28939, lng: -55.82316, distritoId: '0701', comentario: 'agua sobre la PY06', confirmaciones: 2, libres: 0,
      cerrado: false, oculto: false, riesgoId: 1,
    })
    const json = JSON.stringify(r)
    expect(json).not.toContain('secreto-dispositivo')
    expect(json).not.toContain('hash-de-ip')
  })
})

describe('vehículos en el estado público', () => {
  it('nunca incluye el teléfono ni el celular, y la base sale a ~1 km', () => {
    const v = vehiculoPublico({
      id: 3, creado: new Date(), renovado: new Date(), vence: new Date(), dispositivo: 'secreto-dispositivo-123456', ipHash: 'hash-de-ip',
      tipo: 'lancha', capacidad: '6 personas', zona: 'Costanera de Encarnación', distritos: ['0701'], horario: 'De 6 a 18',
      contacto: 'whatsapp', telefono: '0981555444', lat: -27.33671, lng: -55.86612, verificado: false, denuncias: 0, enRevision: false, oculto: false,
    })
    const json = JSON.stringify(v)
    expect(json).not.toContain('0981555444')
    expect(json).not.toContain('555')
    expect(json).not.toContain('secreto-dispositivo')
    expect(json).not.toContain('hash-de-ip')
    expect(v).not.toHaveProperty('telefono')
    expect(v.lat).toBe(-27.34)
  })
})
