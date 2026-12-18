import { z } from 'zod'

const querySchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(5).max(50).default(20),
})

export default defineEventHandler(async (event) => {
  await requerirModerador(event)
  const parsed = querySchema.safeParse(getQuery(event))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Parámetros inválidos' })
  const q = parsed.data
  const offset = (q.pagina - 1) * q.porPagina
  const { sql } = usarDb()
  const [fila] = await sql<{ r: { total: number; items: { creado: string; accion: string; objeto: string; objetoId: string; detalle: string | null }[] } }[]>`
    select json_build_object(
      'total', (select count(*)::int from registro_moderacion),
      'items', coalesce((select json_agg(x) from (
        select creado, accion, objeto, objeto_id as "objetoId", detalle
        from registro_moderacion
        order by creado desc
        limit ${q.porPagina} offset ${offset}) x), '[]')
    ) as r`
  return {
    pagina: q.pagina,
    porPagina: q.porPagina,
    total: Number(fila?.r.total ?? 0),
    items: fila?.r.items ?? [],
  }
})
