import { createHmac } from 'node:crypto'
import type { H3Event } from 'h3'
import type { ZodType } from 'zod'

export function hashIp(event: H3Event): string {
  const ip =
    getHeader(event, 'x-vercel-forwarded-for')?.split(',')[0]?.trim()
    || (process.env.VERCEL ? getHeader(event, 'x-real-ip')?.trim() : undefined)
    || getRequestIP(event, { xForwardedFor: Boolean(process.env.VERCEL) })
    || 'sin-ip'
  return createHmac('sha256', salIp(event)).update(ip).digest('hex').slice(0, 32)
}

export function verificarOrigenPublico(event: H3Event, exigirCabecera = false) {
  if (event.method === 'GET' || event.method === 'HEAD') return
  const fetchSite = getHeader(event, 'sec-fetch-site')
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Pedido rechazado' })
  }
  const origin = getHeader(event, 'origin')
  if (origin) {
    const host = getRequestHost(event, { xForwardedHost: true })
    try {
      if (new URL(origin).host !== host) {
        throw createError({ statusCode: 403, statusMessage: 'Origen no permitido' })
      }
    } catch (e) {
      if ((e as { statusCode?: number }).statusCode === 403) throw e
      throw createError({ statusCode: 403, statusMessage: 'Origen inválido' })
    }
  }
  if (exigirCabecera && getHeader(event, 'x-requested-with') !== 'tape') {
    throw createError({ statusCode: 403, statusMessage: 'Falta cabecera de seguridad' })
  }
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
export async function controlarEnvio(
  event: H3Event,
  dispositivo: string,
  tipo: string,
  topeTipoIp?: { maximo: number; segundos?: number },
) {
  const ip = hashIp(event)
  const reglas = [
    { clave: `d:${tipo}:${dispositivo}`, segundos: 60, maximo: 1 },
    { clave: `i:${ip}`, segundos: 600, maximo: 40 },
    { clave: 'global', segundos: 60, maximo: 600 },
    ...(topeTipoIp ? [{ clave: `i:${tipo}:${ip}`, segundos: topeTipoIp.segundos ?? 600, maximo: topeTipoIp.maximo }] : []),
  ]
  const [porDispositivo, porIp, global, porTipoIp = true] = await permitirVarios(reglas)
  if (!porDispositivo) throw createError({ statusCode: 429, statusMessage: 'Esperá un minuto antes de enviar otro reporte.' })
  if (!porIp || !global || !porTipoIp) throw createError({ statusCode: 429, statusMessage: 'Hay muchos envíos ahora. Probá de nuevo en unos minutos.' })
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
