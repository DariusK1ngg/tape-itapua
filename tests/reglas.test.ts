import { describe, expect, it } from 'vitest'
import {
  aplicarVoto, calcularSemaforo, faltaTexto, haceTexto, HORA, MIN, nuevaRuta, pesoRuta, redondearPublico, rutaVigente,
  type DatoHogar,
} from '#shared/reglas'

const t0 = new Date('2026-12-14T15:00:00-03:00')
const mas = (ms: number) => new Date(t0.getTime() + ms)

describe('vencimiento de rutas', () => {
  it('un reporte nuevo vence a las 48 horas', () => {
    const r = nuevaRuta(t0)
    expect(r.vence.getTime() - t0.getTime()).toBe(48 * HORA)
    expect(rutaVigente(r, mas(47 * HORA + 59 * MIN))).toBe(true)
    expect(rutaVigente(r, mas(48 * HORA))).toBe(false)
  })

  it('un choque dura 6 horas, también al confirmarlo', () => {
    const r = nuevaRuta(t0, 'choque')
    expect(r.vence).toEqual(mas(6 * HORA))
    expect(aplicarVoto(r, 'sigue', mas(5 * HORA)).vence).toEqual(mas(11 * HORA))
  })

  it('cada confirmación lo extiende 48 horas desde ese momento', () => {
    let r = nuevaRuta(t0)
    r = aplicarVoto(r, 'sigue', mas(2 * HORA))
    expect(r.confirmaciones).toBe(1)
    expect(r.vence.getTime()).toBe(mas(50 * HORA).getTime())
    expect(r.actualizado.getTime()).toBe(mas(2 * HORA).getTime())
    expect(rutaVigente(r, mas(4 * HORA))).toBe(true)
  })

  it('"ya está libre" baja su peso y acorta la vida a 1 hora como máximo', () => {
    const r = aplicarVoto(nuevaRuta(t0), 'libre', mas(10 * MIN))
    expect(r.libres).toBe(1)
    expect(r.cerrado).toBe(false)
    expect(r.vence.getTime()).toBe(mas(70 * MIN).getTime())
    expect(pesoRuta(r)).toBeLessThan(1)
  })

  it('no alarga la vida si ya vencía antes', () => {
    const r = aplicarVoto(nuevaRuta(t0), 'libre', mas(47 * HORA + 30 * MIN))
    expect(r.vence.getTime()).toBe(mas(48 * HORA).getTime())
  })

  it('si la moderación lo extendió, ni una confirmación ni un solo "libre" lo acortan', () => {
    const extendida = { ...nuevaRuta(t0), vence: mas(72 * HORA) }
    expect(aplicarVoto(extendida, 'sigue', mas(HORA)).vence).toEqual(mas(72 * HORA))
    expect(aplicarVoto(extendida, 'libre', mas(HORA)).vence).toEqual(mas(72 * HORA))
  })

  it('dos "libre" sin confirmaciones lo cierran', () => {
    let r = aplicarVoto(nuevaRuta(t0), 'libre', mas(MIN))
    r = aplicarVoto(r, 'libre', mas(2 * MIN))
    expect(r.cerrado).toBe(true)
    expect(rutaVigente(r, mas(3 * MIN))).toBe(false)
  })

  it('con varias confirmaciones hacen falta 3 "libre" para cerrarlo', () => {
    let r = nuevaRuta(t0)
    for (let i = 1; i <= 3; i++) r = aplicarVoto(r, 'sigue', mas(i * MIN))
    r = aplicarVoto(r, 'libre', mas(10 * MIN))
    r = aplicarVoto(r, 'libre', mas(11 * MIN))
    expect(r.cerrado).toBe(false)
    r = aplicarVoto(r, 'libre', mas(12 * MIN))
    expect(r.cerrado).toBe(true)
  })

  it('un reporte cerrado no se reabre con votos', () => {
    let r = aplicarVoto(aplicarVoto(nuevaRuta(t0), 'libre', mas(MIN)), 'libre', mas(2 * MIN))
    r = aplicarVoto(r, 'sigue', mas(3 * MIN))
    expect(r.cerrado).toBe(true)
    expect(r.confirmaciones).toBe(0)
  })
})

describe('textos de tiempo', () => {
  it('hace', () => {
    expect(haceTexto(t0, mas(30_000))).toBe('recién')
    expect(haceTexto(t0, mas(25 * MIN))).toBe('hace 25 min')
    expect(haceTexto(t0, mas(HORA + 20 * MIN))).toBe('hace 1 h 20 min')
    expect(haceTexto(t0, mas(5 * HORA))).toBe('hace 5 h')
  })
  it('falta', () => {
    expect(faltaTexto(mas(2 * HORA + 15 * MIN), t0)).toBe('en 2 h 15 min')
    expect(faltaTexto(mas(40 * MIN), t0)).toBe('en 40 min')
  })
})

describe('privacidad', () => {
  it('redondea a 3 decimales (~100 m)', () => {
    expect(redondearPublico(-27.336789)).toBe(-27.337)
    expect(redondearPublico(-55.86612)).toBe(-55.866)
  })
})

describe('semáforo', () => {
  const ok: DatoHogar = { luz: true, agua: 'si', aguaCasa: 'no', senal: 'buena' }
  const mal: DatoHogar = { luz: false, agua: 'no', aguaCasa: 'adentro', senal: 'sin' }

  it('gris con menos de 3 reportes', () => {
    expect(calcularSemaforo([mal, mal]).color).toBe('gris')
    expect(calcularSemaforo([]).color).toBe('gris')
  })

  it('verde, amarillo y rojo según el índice', () => {
    expect(calcularSemaforo([ok, ok, ok]).color).toBe('verde')
    expect(calcularSemaforo([mal, mal, mal]).color).toBe('rojo')
    const sinLuz: DatoHogar = { ...ok, luz: false }
    expect(calcularSemaforo([sinLuz, sinLuz, ok]).color).toBe('verde')
    expect(calcularSemaforo([sinLuz, sinLuz, sinLuz]).color).toBe('amarillo')
  })

  it('calcula los porcentajes', () => {
    const r = calcularSemaforo([mal, ok, ok, ok])
    expect(r.sinLuz).toBe(0.25)
    expect(r.aguaCasa).toBe(0.25)
    expect(r.reportes).toBe(4)
  })
})
