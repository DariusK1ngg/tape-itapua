import { z } from 'zod'

export const LIMITES_ITAPUA = { latMin: -27.75, latMax: -25.85, lngMin: -56.85, lngMax: -54.45 } as const

export const OPERADORAS = ['Tigo', 'Personal', 'Claro'] as const
export const TIPOS_RUTA = ['agua', 'cortado', 'puente', 'arbol', 'tierra'] as const
export const LUZ_DESDE = ['horas', 'hoy', 'ayer', 'dias'] as const
export const RAPIDOS = ['volvio_luz', 'corto_agua', 'bajo_agua', 'sigue_igual'] as const
export type TipoRuta = (typeof TIPOS_RUTA)[number]
export type Rapido = (typeof RAPIDOS)[number]

const lat = z.number().finite().min(LIMITES_ITAPUA.latMin).max(LIMITES_ITAPUA.latMax)
const lng = z.number().finite().min(LIMITES_ITAPUA.lngMin).max(LIMITES_ITAPUA.lngMax)

export const dispositivoSchema = z.string().regex(/^[a-zA-Z0-9-]{16,64}$/, 'Identificador inválido')

const comentario = z
  .string()
  .trim()
  .max(140, 'Máximo 140 caracteres')
  .optional()
  .transform((v) => (v ? v : undefined))

// Campo trampa: las personas no lo ven; si viene con algo, es un bot.
const trampa = z.string().max(0).optional()

export const hogarSchema = z
  .object({
    dispositivo: dispositivoSchema,
    lat,
    lng,
    luz: z.boolean(),
    luzDesde: z.enum(LUZ_DESDE).optional(),
    agua: z.enum(['si', 'poca', 'no']),
    aguaCasa: z.enum(['no', 'calle', 'adentro']),
    senal: z.enum(['buena', 'intermitente', 'sin']),
    operadora: z.enum(OPERADORAS),
    comentario,
    web: trampa,
  })
  .refine((d) => d.luz || d.luzDesde, { message: 'Contanos desde cuándo no hay luz', path: ['luzDesde'] })

export const rapidoSchema = z.object({
  dispositivo: dispositivoSchema,
  cambio: z.enum(RAPIDOS),
  web: trampa,
})

export const rutaSchema = z.object({
  dispositivo: dispositivoSchema,
  lat,
  lng,
  tipo: z.enum(TIPOS_RUTA),
  comentario,
  web: trampa,
})

export const votoRutaSchema = z.object({
  dispositivo: dispositivoSchema,
  voto: z.enum(['sigue', 'libre']),
  web: trampa,
})

export type HogarEntrada = z.input<typeof hogarSchema>
export type RutaEntrada = z.input<typeof rutaSchema>

// Palabras que hacen aparecer el aviso de llamar antes de enviar
const PALABRAS_PELIGRO = ['atrapad', 'ahog', 'herid', 'techo', 'arrastr', 'desaparec', 'no puedo salir', 'auxilio', 'socorro', 'rescate']

export function pidePeligro(texto: string | undefined | null): boolean {
  if (!texto) return false
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  return PALABRAS_PELIGRO.some((p) => t.includes(p))
}
