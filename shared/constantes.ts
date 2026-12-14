// Constantes sin dependencias, para que la carga inicial no arrastre Zod
export const LIMITES_ITAPUA = { latMin: -27.75, latMax: -25.85, lngMin: -56.85, lngMax: -54.45 } as const

export const OPERADORAS = ['Tigo', 'Personal', 'Claro'] as const
export const TIPOS_RUTA = ['agua', 'cortado', 'puente', 'arbol', 'tierra'] as const
export const LUZ_DESDE = ['horas', 'hoy', 'ayer', 'dias'] as const
export const RAPIDOS = ['volvio_luz', 'corto_agua', 'bajo_agua', 'sigue_igual'] as const
export type TipoRuta = (typeof TIPOS_RUTA)[number]
export type Rapido = (typeof RAPIDOS)[number]
