import { z } from 'zod'
import { OBJETOS_FOTO } from './foto'

import {
  FUENTES_OFICIALES, LIMITES_ITAPUA, LUZ_DESDE, MOTIVOS_DENUNCIA, OPERADORAS, RAPIDOS, TIPOS_AYUDA, TIPOS_OFICIAL, TIPOS_RUTA, TIPOS_VEHICULO,
} from './constantes'

export * from './constantes'

const lat = z.number().finite().min(LIMITES_ITAPUA.latMin).max(LIMITES_ITAPUA.latMax)
const lng = z.number().finite().min(LIMITES_ITAPUA.lngMin).max(LIMITES_ITAPUA.lngMax)

export const dispositivoSchema = z.string().regex(/^[a-zA-Z0-9-]{16,64}$/, 'Identificador inválido')

const comentario = z
  .string()
  .trim()
  .max(140, 'Máximo 140 caracteres')
  .optional()
  .transform((v) => (v ? v : undefined))

// Teléfono paraguayo: 09xx xxx xxx o fijo con código de área. Se guarda sin espacios.
export const telefonoSchema = z
  .string()
  .transform((v) => v.replace(/[\s().-]/g, '').replace(/^\+?595/, '0'))
  .pipe(z.string().regex(/^0\d{8,9}$/, 'Escribí el número con el código: 0981 123 456 o 071 204 600'))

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
    telefono: telefonoSchema.optional(),
    contacto: z.enum(['whatsapp', 'llamada']).optional(),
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

const texto = (max: number, msg?: string) =>
  z.string().trim().max(max, msg ?? `Máximo ${max} caracteres`)

export const ayudaSchema = z.object({
  dispositivo: dispositivoSchema,
  lat,
  lng,
  nombre: texto(80).min(3, 'Poné un nombre que se reconozca, por ejemplo "Parroquia San Roque"'),
  tipos: z.array(z.enum(TIPOS_AYUDA)).min(1, 'Elegí qué se ofrece').max(7),
  detalle: texto(200).optional().transform((v) => v || undefined),
  horario: texto(80).optional().transform((v) => v || undefined),
  web: trampa,
}).refine((d) => !d.tipos.includes('albergue'), { message: 'Los albergues los carga solo la moderación, con la fuente oficial', path: ['tipos'] })

export const votoAyudaSchema = z.object({
  dispositivo: dispositivoSchema,
  voto: z.enum(['sigue', 'no_esta']),
  web: trampa,
})

export const vehiculoSchema = z.object({
  dispositivo: dispositivoSchema,
  tipo: z.enum(TIPOS_VEHICULO),
  capacidad: texto(60).min(1, 'Contá cuántas personas o cuánta carga lleva'),
  zona: texto(120).min(3, 'Contá hasta dónde podés ir'),
  distritos: z.array(z.string().regex(/^07(0[1-9]|[12]\d|30)$/)).min(1, 'Elegí al menos un distrito').max(30),
  horario: texto(80).min(2, 'Contá en qué horario estás disponible'),
  contacto: z.enum(['whatsapp', 'llamada']),
  telefono: telefonoSchema,
  lat: lat.optional(),
  lng: lng.optional(),
  gratis: z.literal(true, { error: 'Para publicar tenés que aceptar que la ayuda es gratuita' }),
  web: trampa,
})

export const dispositivoSoloSchema = z.object({ dispositivo: dispositivoSchema, web: trampa })

export const denunciaSchema = z.object({
  dispositivo: dispositivoSchema,
  motivo: z.enum(MOTIVOS_DENUNCIA),
  detalle: texto(140).optional().transform((v) => v || undefined),
  web: trampa,
})

export const avisoOficialSchema = z.object({
  tipo: z.enum(TIPOS_OFICIAL),
  titulo: texto(120).min(5),
  detalle: texto(400).optional().transform((v) => v || undefined),
  fuente: z.enum(FUENTES_OFICIALES),
  fuenteUrl: z.url({ protocol: /^https?$/, error: 'El enlace a la fuente tiene que empezar con http' }),
  lat: lat.optional(),
  lng: lng.optional(),
  distritoId: z.string().regex(/^07\d{2}$/).optional(),
  horasVigencia: z.number().int().min(1).max(24 * 14).default(48),
})

export const albergueSchema = z.object({
  nombre: texto(80).min(3),
  lat,
  lng,
  detalle: texto(200).optional().transform((v) => v || undefined),
  fuente: z.enum(FUENTES_OFICIALES),
  fuenteUrl: z.url({ protocol: /^https?$/ }),
})

export const riesgoSchema = z.object({
  nombre: texto(120).min(3, 'Poné un nombre que se reconozca, por ejemplo "Arroyo Porã · PY06"'),
  detalle: texto(400).min(5, 'Contá qué pasa en ese lugar'),
  fuente: texto(200).optional().transform((v) => v || 'Moderación'),
  lat,
  lng,
})

// Campos que acompañan a la foto (van en un formulario multipart, por eso el id llega como texto)
export const fotoSchema = z.object({
  dispositivo: dispositivoSchema,
  objeto: z.enum(OBJETOS_FOTO),
  id: z.coerce.number().int().positive(),
})

const idMod = z.coerce.number().int().positive()
const horas = z.number().int().min(1).max(24 * 14).optional()
const opcional = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`).nullish().transform((v) => (v ? v : null))

export const accionModSchema = z.object({
  objeto: z.enum(['vehiculo', 'ruta', 'ayuda', 'hogar', 'riesgo', 'oficial', 'foto', 'comentario']),
  id: idMod,
  accion: z.enum(['ocultar', 'restaurar', 'verificar', 'confirmar', 'aprobar']),
  detalle: z.string().trim().max(200).optional(),
})

export const editarModSchema = z.discriminatedUnion('objeto', [
  z.object({
    objeto: z.literal('ruta'),
    id: idMod,
    horas,
    tipo: z.enum(TIPOS_RUTA),
    comentario: opcional(140),
  }),
  z.object({
    objeto: z.literal('ayuda'),
    id: idMod,
    horas,
    nombre: texto(80).min(3, 'Mínimo 3 caracteres'),
    tipos: z.array(z.enum(TIPOS_AYUDA)).min(1, 'Elegí al menos un tipo').max(7),
    detalle: opcional(200),
    horario: opcional(80),
  }),
  z.object({
    objeto: z.literal('vehiculo'),
    id: idMod,
    horas,
    tipo: z.enum(TIPOS_VEHICULO),
    capacidad: texto(60).min(1, 'Indicá la capacidad'),
    zona: texto(120).min(3, 'Indicá la zona'),
    horario: texto(80).min(2, 'Indicá el horario'),
    contacto: z.enum(['whatsapp', 'llamada']),
    telefono: telefonoSchema,
  }),
  z.object({
    objeto: z.literal('hogar'),
    id: idMod,
    horas,
    luz: z.boolean(),
    luzDesde: z.enum(LUZ_DESDE).nullish().transform((v) => v ?? null),
    agua: z.enum(['si', 'poca', 'no']),
    aguaCasa: z.enum(['no', 'calle', 'adentro']),
    senal: z.enum(['buena', 'intermitente', 'sin']),
    operadora: z.enum(OPERADORAS),
    comentario: opcional(140),
    quitarTelefono: z.boolean().optional(),
  }),
  z.object({
    objeto: z.literal('oficial'),
    id: idMod,
    horas,
    tipo: z.enum(TIPOS_OFICIAL),
    titulo: texto(120).min(5, 'Mínimo 5 caracteres'),
    detalle: opcional(400),
    fuente: z.enum(FUENTES_OFICIALES),
    fuenteUrl: z.url({ protocol: /^https?$/, error: 'El enlace tiene que empezar con http' }),
  }),
  z.object({
    objeto: z.literal('riesgo'),
    id: idMod,
    nombre: texto(120).min(3, 'Mínimo 3 caracteres'),
    detalle: z.string().trim().max(400, 'Máximo 400 caracteres'),
    fuente: z.string().trim().max(200, 'Máximo 200 caracteres'),
  }),
])
