import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import type { ZodType } from 'zod'

export function hashIp(event: H3Event): string {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'sin-ip'
  const sal = useRuntimeConfig(event).ipSalt || 'tape-itapua'
  return createHash('sha256').update(`${sal}:${ip}`).digest('hex').slice(0, 32)
}

// Cuenta envíos en una ventana fija. Devuelve false si se pasó del máximo.
export async function permitir(clave: string, segundos: number, maximo: number): Promise<boolean> {
  const { sql } = usarDb()
  const [fila] = await sql<{ cuenta: number }[]>`
    insert into limites (clave, ventana, cuenta)
    values (${clave}, to_timestamp(floor(extract(epoch from now()) / ${segundos}) * ${segundos}), 1)
    on conflict (clave, ventana) do update set cuenta = limites.cuenta + 1
    returning cuenta`
  return (fila?.cuenta ?? 1) <= maximo
}

// Un envío por minuto por dispositivo. Por IP el tope es más alto porque
// Tigo, Personal y Claro comparten la misma IP entre muchos celulares.
export async function controlarEnvio(event: H3Event, dispositivo: string, tipo: string) {
  const ip = hashIp(event)
  const [porDispositivo, porIp, global] = await Promise.all([
    permitir(`d:${tipo}:${dispositivo}`, 60, 1),
    permitir(`i:${ip}`, 600, 40),
    permitir('global', 60, 600),
  ])
  if (!porDispositivo) throw createError({ statusCode: 429, statusMessage: 'Esperá un minuto antes de enviar otro reporte.' })
  if (!porIp || !global) throw createError({ statusCode: 429, statusMessage: 'Hay muchos envíos ahora. Probá de nuevo en unos minutos.' })
  return ip
}

// Devuelve null si cayó en el campo trampa: el handler responde "ok" sin guardar nada.
export async function leerValidado<T>(event: H3Event, esquema: ZodType<T>): Promise<T | null> {
  const cuerpo = await readBody(event).catch(() => null)
  if (cuerpo && typeof cuerpo === 'object' && 'web' in cuerpo && (cuerpo as { web?: unknown }).web) return null
  const r = esquema.safeParse(cuerpo)
  if (!r.success) {
    const primero = r.error.issues[0]
    throw createError({ statusCode: 400, statusMessage: primero?.message ?? 'Datos inválidos', data: r.error.issues })
  }
  return r.data
}
