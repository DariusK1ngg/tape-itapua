import { z } from 'zod'

const params = z.object({ tipo: z.enum(['distrito', 'barrio', 'tramo']), id: z.string().regex(/^\d{1,10}$/) })

export default defineEventHandler(async (event) => {
  const p = params.safeParse(getRouterParams(event))
  if (!p.success) throw createError({ statusCode: 404, statusMessage: 'No encontrado' })
  setHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=60')
  if (p.data.tipo === 'tramo') return tramoDe(Number(p.data.id))
  return resumenDe(p.data.tipo, p.data.id)
})
