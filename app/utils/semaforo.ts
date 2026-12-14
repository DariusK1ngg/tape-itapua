import { calcularSemaforo, HORA, type ResultadoSemaforo } from '#shared/reglas'
import type { HogarPublico } from '#shared/tipos'

// Cuenta el último reporte de cada celular de las últimas 12 horas (el estado ya trae uno por celular)
export const VENTANA_HORAS = 12

export interface Zonas {
  barrios: Map<string, ResultadoSemaforo>
  distritos: Map<string, ResultadoSemaforo>
}

export function semaforoPorZona(hogares: HogarPublico[], ahora: Date): Zonas {
  const desde = ahora.getTime() - VENTANA_HORAS * HORA
  const porBarrio = new Map<string, HogarPublico[]>()
  const porDistrito = new Map<string, HogarPublico[]>()
  for (const h of hogares) {
    if (new Date(h.t).getTime() < desde) continue
    if (h.b) porBarrio.set(h.b, [...(porBarrio.get(h.b) ?? []), h])
    if (h.d) porDistrito.set(h.d, [...(porDistrito.get(h.d) ?? []), h])
  }
  const calc = (m: Map<string, HogarPublico[]>) => new Map([...m].map(([k, v]) => [k, calcularSemaforo(v)]))
  return { barrios: calc(porBarrio), distritos: calc(porDistrito) }
}

export const COLOR_SEMAFORO = { rojo: '#c62d2d', amarillo: '#d99a00', verde: '#3f8a3a', gris: '#8c918f' } as const
