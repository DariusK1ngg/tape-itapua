import { z } from 'zod'

// Sirve una foto aprobada: redirige a un enlace firmado de Storage que dura una hora.
// Las pendientes y rechazadas no existen para el público.
export default defineEventHandler(async (event) => {
  const p = z.object({ id: z.coerce.number().int().positive() }).safeParse(getRouterParams(event))
  if (!p.success) throw createError({ statusCode: 404, statusMessage: 'No encontrada' })
  const { sql } = usarDb()
  const [f] = await sql<{ archivo: string }[]>`select archivo from fotos where id = ${p.data.id} and estado = 'aprobada'`
  if (!f) throw createError({ statusCode: 404, statusMessage: 'No encontrada' })
  const url = (await firmarFotos(event, [f.archivo], 3600)).get(f.archivo)
  if (!url) throw createError({ statusCode: 404, statusMessage: 'No encontrada' })
  setHeader(event, 'Cache-Control', 'public, max-age=1800, s-maxage=1800')
  return sendRedirect(event, url, 302)
})
