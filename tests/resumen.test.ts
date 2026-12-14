import { describe, expect, it } from 'vitest'
import { horaPy, lineaTramos, resumirDistritos, resumirZona, textoCompartirTramo, textoCompartirZona } from '#shared/resumen'
import type { Estado, RutaPublica } from '#shared/tipos'

const ahora = new Date('2026-12-14T18:30:00Z')
const ruta: RutaPublica = {
  id: 7, tipo: 'agua', lat: -27.289, lng: -55.823, d: '0701', comentario: 'el agua tapa la PY06', creado: '2026-12-14T18:00:00Z',
  actualizado: '2026-12-14T18:05:00Z', vence: '2026-12-14T21:05:00Z', confirmaciones: 2, libres: 0, riesgoId: 1,
}
const vacio: Estado = { generado: ahora.toISOString(), hogares: [], rutas: [], riesgo: [], ayuda: [], vehiculos: [], oficiales: [] }
const zona = { tipo: 'distrito' as const, id: '0701', nombre: 'Encarnación', distrito: 'Encarnación', distritoId: '0701' }

describe('textos para compartir', () => {
  it('la hora sale en hora de Paraguay', () => {
    expect(horaPy(ahora)).toBe('14/12 15:30')
  })

  it('sin tramos aclara que no quiere decir que estén libres', () => {
    const t = lineaTramos([], ahora)
    expect(t).toContain('No quiere decir que estén libres')
    const r = resumirZona(vacio, zona, new Map(), ahora)
    const texto = textoCompartirZona(r, 'https://x/d/0701', ahora)
    expect(texto).not.toMatch(/se puede pasar|transitable|habilitad/i)
    expect(texto).toContain('911')
  })

  it('con tramos dice cuántos y cuándo fue el último aviso', () => {
    const r = resumirZona({ ...vacio, rutas: [ruta] }, zona, new Map(), ahora)
    expect(textoCompartirZona(r, 'https://x/d/0701', ahora)).toContain('1 tramo con problemas: agua sobre la calzada (hace 25 min)')
  })

  it('el aviso de un tramo lleva la hora y la advertencia', () => {
    const t = textoCompartirTramo(ruta, 'Encarnación', 'https://x/t/7', ahora)
    expect(t).toContain('15:05')
    expect(t).toContain('3 vecinos')
    expect(t).toContain('sin verificar')
  })

  it('un punto de riesgo con aviso no aparece como "sin reportes"', () => {
    const riesgo = [{ id: 1, nombre: 'Arroyo Porã', detalle: '', lat: 0, lng: 0, d: '0701', ruta: 'PY06', aVerificar: true }]
    const r = resumirZona({ ...vacio, rutas: [ruta], riesgo }, zona, new Map(), ahora)
    expect(r.riesgoSinReportes).toHaveLength(0)
  })
})

describe('resumen por distrito', () => {
  it('cuenta los tramos de cada distrito y deja en gris los que no tienen hogares', () => {
    const lista = resumirDistritos({ ...vacio, rutas: [ruta, { ...ruta, id: 8 }] }, [
      { id: '0701', nombre: 'Encarnación' },
      { id: '0714', nombre: 'Hohenau' },
    ], ahora)
    expect(lista[0]).toMatchObject({ id: '0701', tramos: 2, color: 'gris', reportes: 0 })
    expect(lista[1]).toMatchObject({ id: '0714', tramos: 0 })
  })
})
