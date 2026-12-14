import type { TipoRuta } from './constantes'
import type { DatoHogar } from './reglas'

// Lo que sale en público. Nunca incluye dispositivo, IP, comentario del hogar ni la ubicación exacta.
export interface HogarPublico extends DatoHogar {
  id: number
  t: string
  lat: number
  lng: number
  d: string | null
  b: string | null
  op: string
  luzDesde: string | null
}

export interface RutaPublica {
  id: number
  tipo: TipoRuta
  lat: number
  lng: number
  d: string | null
  comentario: string | null
  creado: string
  actualizado: string
  vence: string
  confirmaciones: number
  libres: number
  riesgoId: number | null
}

export interface RiesgoPublico {
  id: number
  nombre: string
  detalle: string
  lat: number
  lng: number
  d: string
  ruta: string | null
  aVerificar: boolean
}

export interface Estado {
  generado: string
  hogares: HogarPublico[]
  rutas: RutaPublica[]
  riesgo: RiesgoPublico[]
}

export const NOMBRE_TIPO_RUTA: Record<TipoRuta, string> = {
  agua: 'Agua sobre la calzada',
  cortado: 'Ruta o camino cortado',
  puente: 'Puente dañado o sobrepasado',
  arbol: 'Árbol o cable caído',
  tierra: 'Camino de tierra intransitable',
}
