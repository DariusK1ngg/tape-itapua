// Constantes sin dependencias, para que la carga inicial no arrastre Zod
export const LIMITES_ITAPUA = { latMin: -27.75, latMax: -25.85, lngMin: -56.85, lngMax: -54.45 } as const

export const OPERADORAS = ['Tigo', 'Personal', 'Claro'] as const
export const TIPOS_RUTA = ['agua', 'cortado', 'puente', 'arbol', 'tierra', 'choque'] as const
export const LUZ_DESDE = ['horas', 'hoy', 'ayer', 'dias'] as const
export const RAPIDOS = ['volvio_luz', 'corto_agua', 'bajo_agua', 'sigue_igual'] as const
export type TipoRuta = (typeof TIPOS_RUTA)[number]
export type Rapido = (typeof RAPIDOS)[number]

export const TIPOS_AYUDA = ['albergue', 'agua', 'carga', 'internet', 'comida', 'bano', 'donaciones'] as const
export type TipoAyuda = (typeof TIPOS_AYUDA)[number]

export const TIPOS_VEHICULO = ['camion', 'camioneta', 'tractor', 'lancha', 'bote', 'moto_agua'] as const
export type TipoVehiculo = (typeof TIPOS_VEHICULO)[number]
export const EMBARCACIONES: readonly TipoVehiculo[] = ['lancha', 'bote', 'moto_agua']

export const MOTIVOS_DENUNCIA = ['cobra', 'no_responde', 'otro'] as const

export const TIPOS_OFICIAL = ['corte', 'ruta_cerrada', 'ruta_habilitada', 'albergue', 'alerta'] as const
export type TipoOficial = (typeof TIPOS_OFICIAL)[number]
export const FUENTES_OFICIALES = [
  'Municipalidad', 'COE', 'Gobernación de Itapúa', 'SEN', 'ANDE', 'ESSAP', 'Patrulla Caminera', 'DMH',
] as const
