import { HOGAR } from '#shared/reglas'
import { z } from 'zod'
import { dispositivoSoloSchema } from '#shared/esquemas'

// Único lugar donde sale el teléfono de un vecino: el del último comentario aprobado de esa casa, con límite por celular y por IP
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenPublico(event, true)
  const id = z.coerce.number().int().positive().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Reporte inválido' })
  const d = await leerValidado(event, dispositivoSoloSchema)
  if (!d) throw createError({ statusCode: 400, statusMessage: 'Pedido inválido' })
  const ip = hashIp(event)
  const [porCelular, porIp, porIpHora] = await permitirVarios([
    { clave: `c:${d.dispositivo}`, segundos: 600, maximo: 6 },
    { clave: `ci:${ip}`, segundos: 600, maximo: 15 },
    { clave: `cih:${ip}`, segundos: 3600, maximo: 30 },
  ])
  if (!porCelular || !porIp || !porIpHora) throw createError({ statusCode: 429, statusMessage: 'Pediste muchos contactos seguidos. Esperá unos minutos.' })
  const { sql } = usarDb()
  const [c] = await sql<{ telefono: string | null }[]>`
    select c.telefono from reportes_hogar c, reportes_hogar h
    where h.id = ${id.data} and not h.oculto and coalesce(h.vence, h.creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now()
      and c.dispositivo = h.dispositivo and c.comentario_estado = 'aprobada' and not c.oculto
      and coalesce(c.vence, c.creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now()
    order by c.creado desc limit 1`
  if (!c?.telefono) throw createError({ statusCode: 404, statusMessage: 'Esta familia ya no tiene un número publicado.' })
  return { telefono: c.telefono }
})
