import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import type { ZodType } from 'zod'

export function hashIp(event: H3Event): string {
  const ip =
    getHeader(event, 'x-vercel-forwarded-for')?.split(',')[0]?.trim()
    || getHeader(event, 'x-real-ip')?.trim()
    || getRequestIP(event, { xForwardedFor: true })
    || 'sin-ip'
  const cfg = useRuntimeConfig(event)
  const sal = cfg.ipSalt || (cfg.supabaseServiceRoleKey ? `ip:${cfg.supabaseServiceRoleKey}` : 'tape-itapua')
  return createHash('sha256').update(`${sal}:${ip}`).digest('hex').slice(0, 32)
}

// Cuenta envíos por clave. La ventana arranca con el primer envío y dura `segundos`; recién al pasar
// ese tiempo vuelve a cero. Todos los contadores van en un solo INSERT (una consulta por pedido).
export async function permitirVarios(reglas: { clave: string; segundos: number; maximo: number }[]): Promise<boolean[]> {
  const { sql } = usarDb()
  const filas = reglas.map((r) => [r.clave, r.segundos])
  const res = await sql<{ clave: string; cuenta: number }[]>`
    insert into limites (clave, ventana, cuenta, segundos)
    select v.clave, now(), 1, v.seg::int from (values ${sql(filas)}) as v(clave, seg)
    on conflict (clave) do update set
      ventana = case when limites.ventana < now() - make_interval(secs => excluded.segundos) then now() else limites.ventana end,
      cuenta = case when limites.ventana < now() - make_interval(secs => excluded.segundos) then 1 else limites.cuenta + 1 end,
      segundos = excluded.segundos
    returning clave, cuenta`
  return reglas.map((r) => (res.find((x) => x.clave === r.clave)?.cuenta ?? 1) <= r.maximo)
}

export async function permitir(clave: string, segundos: number, maximo: number): Promise<boolean> {
  const [ok] = await permitirVarios([{ clave, segundos, maximo }])
  return ok ?? true
}

// Un envío por minuto por dispositivo. Por IP el tope es más alto porque
// Tigo, Personal y Claro comparten la misma IP entre muchos celulares.
export async function controlarEnvio(event: H3Event, dispositivo: string, tipo: string) {
  const ip = hashIp(event)
  const [porDispositivo, porIp, global] = await permitirVarios([
    { clave: `d:${tipo}:${dispositivo}`, segundos: 60, maximo: 1 },
    { clave: `i:${ip}`, segundos: 600, maximo: 40 },
    { clave: 'global', segundos: 60, maximo: 600 },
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
