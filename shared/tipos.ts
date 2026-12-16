import type { TipoAyuda, TipoOficial, TipoRuta, TipoVehiculo } from './constantes'
import type { DatoHogar } from './reglas'

// Lo que sale en público. Nunca incluye dispositivo, IP ni la ubicación exacta. El comentario, solo aprobado por la moderación.
export interface HogarPublico extends DatoHogar {
  id: number
  t: string
  lat: number
  lng: number
  d: string | null
  b: string | null
  op: string
  luzDesde: string | null
  comentario?: string
  // Solo dice cómo se lo puede contactar; el número se pide aparte
  contacto?: 'whatsapp' | 'llamada'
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

export interface AyudaPublica {
  id: number
  nombre: string
  tipos: TipoAyuda[]
  detalle: string | null
  horario: string | null
  lat: number
  lng: number
  d: string | null
  oficial: boolean
  fuente: string | null
  fuenteUrl: string | null
  confirmado: string
  vence: string
  confirmaciones: number
  noEsta: number
}

// Sin teléfono: se pide aparte, al tocar "contactar"
export interface VehiculoPublico {
  id: number
  tipo: TipoVehiculo
  capacidad: string
  zona: string
  distritos: string[]
  horario: string
  contacto: 'whatsapp' | 'llamada'
  lat: number | null
  lng: number | null
  verificado: boolean
  renovado: string
  vence: string
}

export interface OficialPublico {
  id: number
  tipo: TipoOficial
  titulo: string
  detalle: string | null
  fuente: string
  fuenteUrl: string
  lat: number | null
  lng: number | null
  d: string | null
  creado: string
  vigenteHasta: string
}

export interface Estado {
  generado: string
  hogares: HogarPublico[]
  rutas: RutaPublica[]
  riesgo: RiesgoPublico[]
  ayuda: AyudaPublica[]
  vehiculos: VehiculoPublico[]
  oficiales: OficialPublico[]
  // Solo las aprobadas por la moderación. Opcional: los estados guardados antes de las fotos no la traen
  fotos?: FotoPublica[]
}

// La imagen se pide a /api/fotos/<id>; acá solo va a qué aviso pertenece
export interface FotoPublica {
  id: number
  o: 'ruta' | 'hogar' | 'ayuda' | 'vehiculo'
  oid: number
}

export const NOMBRE_TIPO_RUTA: Record<TipoRuta, string> = {
  agua: 'Agua sobre la calzada',
  cortado: 'Ruta o camino cortado',
  choque: 'Choque o accidente',
  puente: 'Puente dañado o sobrepasado',
  arbol: 'Árbol o cable caído',
  tierra: 'Camino de tierra intransitable',
}

export const NOMBRE_TIPO_AYUDA: Record<TipoAyuda, string> = {
  albergue: 'Albergue',
  agua: 'Agua potable',
  carga: 'Carga de celular',
  internet: 'Internet',
  comida: 'Comida',
  bano: 'Baño',
  donaciones: 'Recibe donaciones',
}

export const NOMBRE_TIPO_VEHICULO: Record<TipoVehiculo, string> = {
  camion: 'Camión o vehículo grande',
  camioneta: 'Camioneta 4x4',
  tractor: 'Tractor',
  lancha: 'Lancha',
  bote: 'Bote',
  moto_agua: 'Moto de agua',
}

export const NOMBRE_TIPO_OFICIAL: Record<TipoOficial, string> = {
  corte: 'Corte programado',
  ruta_cerrada: 'Ruta cerrada',
  ruta_habilitada: 'Ruta habilitada',
  albergue: 'Albergue oficial',
  alerta: 'Alerta',
}

export type Capa = 'todo' | 'rutas' | 'ayuda' | 'oficial'
