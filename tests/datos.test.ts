import { describe, expect, it } from 'vitest'
import { aCsv } from '#shared/datos'

describe('exportación CSV segura', () => {
  it('neutraliza fórmulas en texto de usuario sin alterar coordenadas negativas', () => {
    const csv = aCsv('rutas', [
      {
        id: 1,
        tipo: 'agua',
        lat: -27.336,
        lng: -55.866,
        distrito: '0701',
        comentario: '=CMD|\' /C calc\'!A0',
        creado: '2026-12-18T12:00:00Z',
        actualizado: '2026-12-18T12:00:00Z',
        vence: '2026-12-20T12:00:00Z',
        confirmaciones: 0,
        libres: 0,
        cerrado: false,
      },
      {
        id: 2,
        tipo: 'cortado',
        lat: -27.29,
        lng: -55.82,
        distrito: '0701',
        comentario: '+1+1',
        creado: '2026-12-18T12:00:00Z',
        actualizado: '2026-12-18T12:00:00Z',
        vence: '2026-12-20T12:00:00Z',
        confirmaciones: 0,
        libres: 0,
        cerrado: false,
      },
    ])
    const lineas = csv.replace(/^\uFEFF/, '').trim().split('\r\n')
    expect(lineas[1]).toContain(';-27.336;-55.866;')
    expect(lineas[1]).toContain(";'=CMD")
    expect(lineas[2]).toContain("'+1+1")
  })
})
