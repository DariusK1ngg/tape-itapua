import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { votoAyudaSchema } from '#shared/esquemas'
import { aplicarVotoAyuda } from '#shared/reglas'
import { puntosAyuda, votosAyuda } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  const id = z.coerce.number().int().positive().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Punto inválido' })
  const d = await leerValidado(event, votoAyudaSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'va')
  const { sql, db } = usarDb()
  const [previo] = await sql`
    select 1 from votos_ayuda where punto_id = ${id.data} and dispositivo = ${d.dispositivo} and creado > now() - interval '12 hours' limit 1`
  if (previo) throw createError({ statusCode: 409, statusMessage: 'Ya avisaste sobre este punto hace poco.' })

  const fila = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(puntosAyuda).where(eq(puntosAyuda.id, id.data)).for('update')
    if (!p || p.oculto || p.cerrado || p.vence <= new Date()) throw createError({ statusCode: 404, statusMessage: 'Este punto ya no está vigente.' })
    const n = aplicarVotoAyuda(p, d.voto, new Date())
    await tx.insert(votosAyuda).values({ puntoId: p.id, dispositivo: d.dispositivo, ipHash, voto: d.voto })
    const [act] = await tx.update(puntosAyuda)
      .set({ vence: n.vence, confirmaciones: n.confirmaciones, noEsta: n.noEsta, cerrado: n.cerrado, ...(d.voto === 'sigue' ? { confirmado: new Date() } : {}) })
      .where(eq(puntosAyuda.id, p.id)).returning()
    return act!
  })
  await avisar(event, fila.cerrado ? 'ayuda_fin' : 'ayuda', fila.cerrado ? { id: fila.id } : ayudaPublica(fila))
  return { ok: true, cerrado: fila.cerrado, ayuda: ayudaPublica(fila) }
})
