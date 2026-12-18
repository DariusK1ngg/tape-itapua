import { describe, expect, it } from 'vitest'
import { accionModSchema, editarModSchema, riesgoSchema } from '#shared/esquemas'

describe('moderación: quitar y editar avisos', () => {
  it('acepta id numérico o texto (bigint de postgres) al quitar o restaurar avisos', () => {
    expect(accionModSchema.safeParse({ objeto: 'ruta', id: '12', accion: 'ocultar' }).success).toBe(true)
    expect(accionModSchema.safeParse({ objeto: 'ayuda', id: 7, accion: 'ocultar' }).success).toBe(true)
    expect(accionModSchema.safeParse({ objeto: 'vehiculo', id: '9', accion: 'ocultar' }).success).toBe(true)
    expect(accionModSchema.safeParse({ objeto: 'hogar', id: '44', accion: 'ocultar' }).success).toBe(true)
    expect(accionModSchema.safeParse({ objeto: 'hogar', id: '44', accion: 'restaurar' }).success).toBe(true)
    expect(accionModSchema.safeParse({ objeto: 'ruta', id: 0, accion: 'ocultar' }).success).toBe(false)
  })

  it('acepta extender un reporte de casa hasta dos semanas', () => {
    const casa = { objeto: 'hogar', id: 15, luz: true, agua: 'no', aguaCasa: 'adentro', senal: 'buena', operadora: 'Tigo' }
    expect(editarModSchema.safeParse({ ...casa, horas: 168 }).success).toBe(true)
    expect(editarModSchema.safeParse({ ...casa, horas: 24 * 15 }).success).toBe(false)
  })

  it('acepta un punto de riesgo nuevo y le pone quién lo cargó si no dice', () => {
    const punto = { nombre: 'Arroyo Porã', detalle: 'El agua tapa la calle', lat: -27.29, lng: -55.82 }
    expect(riesgoSchema.parse(punto).fuente).toBe('Moderación')
    expect(riesgoSchema.safeParse({ ...punto, lat: -25.3 }).success).toBe(false)
    expect(riesgoSchema.safeParse({ ...punto, detalle: '' }).success).toBe(false)
  })

  it('valida la edición de cada tipo de aviso de vecinos y oficiales', () => {
    expect(editarModSchema.safeParse({ objeto: 'ruta', id: '5', tipo: 'cortado', comentario: 'Agua alta en el puente' }).success).toBe(true)
    expect(editarModSchema.safeParse({ objeto: 'ruta', id: 5, tipo: 'agua', comentario: '' }).success).toBe(true)

    expect(editarModSchema.safeParse({
      objeto: 'ayuda', id: '3', nombre: 'Club Atlético', tipos: ['agua', 'comida'], detalle: 'Hasta las 20 h', horario: '8 a 20 h',
    }).success).toBe(true)
    expect(editarModSchema.safeParse({ objeto: 'ayuda', id: 3, nombre: 'AB', tipos: ['agua'] }).success).toBe(false)

    expect(editarModSchema.safeParse({
      objeto: 'vehiculo', id: '2', tipo: 'camioneta', capacidad: '4 personas', zona: 'Encarnación y Cambyretá',
      horario: 'Todo el día', contacto: 'whatsapp', telefono: '0981 123 456',
    }).success).toBe(true)

    expect(editarModSchema.safeParse({
      objeto: 'hogar', id: '15', luz: false, luzDesde: 'ayer', agua: 'poca', aguaCasa: 'calle',
      senal: 'intermitente', operadora: 'Tigo', comentario: 'Calle inundada',
    }).success).toBe(true)

    expect(editarModSchema.safeParse({
      objeto: 'oficial', id: '1', tipo: 'alerta', titulo: 'Corte de energía en San Pedro',
      detalle: 'Cuadrilla trabajando', fuente: 'ANDE', fuenteUrl: 'https://www.ande.gov.py/aviso',
    }).success).toBe(true)

    expect(editarModSchema.safeParse({
      objeto: 'riesgo', id: 4, nombre: 'Arroyo Porã · PY06', detalle: 'Desborde frecuente', fuente: 'ABC Color',
    }).success).toBe(true)
  })
})
