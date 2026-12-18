import { z } from 'zod'
import { HOGAR } from '#shared/reglas'

// Sirve una foto aprobada: redirige a un enlace firmado de Storage que dura una hora.
// Las pendientes, rechazadas o de avisos ocultos/vencidos no existen para el público.
export default defineEventHandler(async (event) => {
  const p = z.object({ id: z.coerce.number().int().positive() }).safeParse(getRouterParams(event))
  if (!p.success) throw createError({ statusCode: 404, statusMessage: 'No encontrada' })
  if (!(await permitir(`fg-get:${hashIp(event)}`, 60, 120))) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiados pedidos' })
  }
  const { sql } = usarDb()
  const [f] = await sql<{ archivo: string }[]>`
    select f.archivo from fotos f
    where f.id = ${p.data.id} and f.estado = 'aprobada'
      and (
        (f.objeto = 'ruta' and exists(select 1 from reportes_ruta r where r.id = f.objeto_id and r.vence > now() and not r.cerrado and not r.oculto))
        or (f.objeto = 'ayuda' and exists(select 1 from puntos_ayuda a where a.id = f.objeto_id and a.vence > now() and not a.cerrado and not a.oculto))
        or (f.objeto = 'vehiculo' and exists(select 1 from vehiculos v where v.id = f.objeto_id and v.vence > now() and not v.oculto and not v.en_revision))
        or (f.objeto = 'hogar' and exists(select 1 from reportes_hogar h where h.id = f.objeto_id and coalesce(h.vence, h.creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not h.oculto))
      )`
  if (!f) throw createError({ statusCode: 404, statusMessage: 'No encontrada' })
  const url = (await firmarFotos(event, [f.archivo], 3600)).get(f.archivo)
  if (!url) throw createError({ statusCode: 404, statusMessage: 'No encontrada' })
  setHeader(event, 'Cache-Control', 'public, max-age=1800, s-maxage=1800')
  return sendRedirect(event, url, 302)
})
