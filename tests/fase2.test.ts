import { describe, expect, it } from 'vitest'
import { aCsv, aGeoJson } from '#shared/datos'
import { aplicarVotoAyuda, AYUDA, contarEnvio, denunciarVehiculo, HORA, renovarVehiculo, VEHICULO, vehiculoVisible } from '#shared/reglas'
import { ayudaSchema, telefonoSchema, vehiculoSchema } from '#shared/esquemas'

const t0 = new Date('2026-12-14T15:00:00-03:00')
const mas = (ms: number) => new Date(t0.getTime() + ms)
const dispositivo = '3f2b9c1e-7a4d-4e8b-9c2a-1b2c3d4e5f60'

describe('puntos de ayuda', () => {
  const nuevo = { vence: mas(AYUDA.vidaHoras * HORA), confirmaciones: 0, noEsta: 0, cerrado: false }

  it('una confirmación extiende 48 h desde ese momento', () => {
    const p = aplicarVotoAyuda(nuevo, 'sigue', mas(40 * HORA))
    expect(p.vence.getTime()).toBe(mas(88 * HORA).getTime())
  })

  it('dos "ya no está" sin confirmaciones lo cierran', () => {
    const p = aplicarVotoAyuda(aplicarVotoAyuda(nuevo, 'no_esta', t0), 'no_esta', t0)
    expect(p.cerrado).toBe(true)
  })

  it('con confirmaciones hacen falta más "ya no está"', () => {
    let p = aplicarVotoAyuda(nuevo, 'sigue', t0)
    p = aplicarVotoAyuda(aplicarVotoAyuda(p, 'sigue', t0), 'no_esta', t0)
    p = aplicarVotoAyuda(p, 'no_esta', t0)
    expect(p.cerrado).toBe(false)
    p = aplicarVotoAyuda(p, 'no_esta', t0)
    expect(p.cerrado).toBe(true)
  })

  it('los vecinos no pueden cargar albergues', () => {
    const base = { dispositivo, lat: -27.33, lng: -55.87, nombre: 'Parroquia San Roque', tipos: ['agua', 'carga'] }
    expect(ayudaSchema.safeParse(base).success).toBe(true)
    expect(ayudaSchema.safeParse({ ...base, tipos: ['albergue'] }).success).toBe(false)
  })
})

describe('vehículos', () => {
  const v = { vence: mas(VEHICULO.vidaHoras * HORA), denuncias: 0, enRevision: false, oculto: false }

  it('vence a las 48 h y se renueva', () => {
    expect(vehiculoVisible(v, mas(47 * HORA))).toBe(true)
    expect(vehiculoVisible(v, mas(48 * HORA))).toBe(false)
    const r = renovarVehiculo(v, mas(20 * HORA))
    expect(vehiculoVisible(r, mas(60 * HORA))).toBe(true)
  })

  it('con 3 denuncias queda oculto en revisión', () => {
    let x = denunciarVehiculo(denunciarVehiculo(v))
    expect(vehiculoVisible(x, t0)).toBe(true)
    x = denunciarVehiculo(x)
    expect(x.enRevision).toBe(true)
    expect(vehiculoVisible(x, t0)).toBe(false)
  })

  it('exige aceptar que es gratis y un teléfono válido', () => {
    const base = {
      dispositivo, tipo: 'camioneta', capacidad: '5 personas', zona: 'Encarnación y Cambyretá', distritos: ['0701', '0703'],
      horario: 'De 7 a 19', contacto: 'whatsapp', telefono: '0981 123 456', gratis: true,
    }
    expect(vehiculoSchema.safeParse(base).success).toBe(true)
    expect(vehiculoSchema.safeParse({ ...base, gratis: false }).success).toBe(false)
    expect(vehiculoSchema.safeParse({ ...base, telefono: '123' }).success).toBe(false)
    expect(vehiculoSchema.safeParse({ ...base, distritos: ['1101'] }).success).toBe(false)
  })

  it('normaliza teléfonos con +595 y espacios', () => {
    expect(telefonoSchema.parse('+595 981 123 456')).toBe('0981123456')
    expect(telefonoSchema.parse('071 204 600')).toBe('071204600')
  })
})

describe('límite de envíos', () => {
  it('un reporte por minuto aunque se cruce el cambio de minuto del reloj', () => {
    const a = contarEnvio(null, new Date('2026-12-14T15:19:37Z'), 60)
    const b = contarEnvio(a, new Date('2026-12-14T15:20:08Z'), 60)
    expect(a.cuenta).toBe(1)
    expect(b.cuenta).toBe(2)
  })

  it('pasado el minuto desde el primer envío vuelve a cero', () => {
    const a = contarEnvio(null, new Date('2026-12-14T15:19:37Z'), 60)
    const b = contarEnvio(a, new Date('2026-12-14T15:20:38Z'), 60)
    expect(b.cuenta).toBe(1)
  })

  it('un envío rechazado no corre la ventana', () => {
    const a = contarEnvio(null, new Date('2026-12-14T15:00:00Z'), 60)
    const b = contarEnvio(a, new Date('2026-12-14T15:00:50Z'), 60)
    const c = contarEnvio(b, new Date('2026-12-14T15:01:01Z'), 60)
    expect(c.cuenta).toBe(1)
  })
})

describe('datos abiertos', () => {
  const vehiculo = { id: 1, tipo: 'lancha', capacidad: '6', zona: 'Costanera', distritos: ['0701'], horario: 'día', contacto: 'whatsapp',
    telefono: '0981555444', dispositivo: 'abc-secreto-1234567890', ip_hash: 'iphash', lat: -27.34, lng: -55.87, verificado: false, creado: 'x', vence: 'y' }

  it('el CSV de vehículos no incluye teléfono, celular ni IP', () => {
    const csv = aCsv('vehiculos', [vehiculo])
    expect(csv).not.toContain('0981555444')
    expect(csv).not.toContain('abc-secreto')
    expect(csv).not.toContain('iphash')
    expect(csv.startsWith('\uFEFFid;tipo;')).toBe(true)
  })

  it('el GeoJSON tampoco', () => {
    const json = JSON.stringify(aGeoJson('vehiculos', [vehiculo]))
    expect(json).not.toContain('0981555444')
    expect(json).not.toContain('abc-secreto')
  })

  it('escapa punto y coma y comillas en el CSV', () => {
    const csv = aCsv('rutas', [{ id: 1, tipo: 'agua', comentario: 'cortado; "no pasa"', lat: 1, lng: 2 }])
    expect(csv).toContain('"cortado; ""no pasa"""')
  })
})
