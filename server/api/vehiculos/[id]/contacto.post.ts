import { z } from 'zod'
import { dispositivoSoloSchema } from '#shared/esquemas'

// Único lugar donde sale el teléfono de un voluntario: un pedido por toque en "contactar",
// con límite por celular y por IP para que nadie pueda juntar la lista entera.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenPublico(event, true)
  const id = z.coerce.number().int().positive().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Vehículo inválido' })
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
  const [v] = await sql<{ telefono: string; contacto: 'whatsapp' | 'llamada' }[]>`
    select telefono, contacto from vehiculos where id = ${id.data} and telefono <> '' and vence > now() and not oculto and not en_revision`
  if (!v) throw createError({ statusCode: 404, statusMessage: 'Este vehículo ya no está disponible.' })
  return { telefono: v.telefono, contacto: v.contacto }
})
