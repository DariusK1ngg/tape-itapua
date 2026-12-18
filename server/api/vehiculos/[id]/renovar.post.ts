import { z } from 'zod'
import { and, eq, sql } from 'drizzle-orm'
import { dispositivoSoloSchema } from '#shared/esquemas'
import { HORA, VEHICULO } from '#shared/reglas'
import { vehiculos } from '../../../db/schema'

// Solo el mismo celular que lo publicó puede renovarlo
export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const id = z.coerce.number().int().positive().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Vehículo inválido' })
  const d = await leerValidado(event, dispositivoSoloSchema)
  if (!d) return { ok: true }
  await controlarEnvio(event, d.dispositivo, 'rv')
  const { db } = usarDb()
  const ahora = new Date()
  const [fila] = await db.update(vehiculos)
    .set({ renovado: ahora, vence: sql`greatest(${vehiculos.vence}, ${new Date(ahora.getTime() + VEHICULO.vidaHoras * HORA).toISOString()}::timestamptz)` })
    .where(and(eq(vehiculos.id, id.data), eq(vehiculos.dispositivo, d.dispositivo), eq(vehiculos.oculto, false)))
    .returning()
  if (!fila) throw createError({ statusCode: 404, statusMessage: 'No encontramos ese vehículo publicado desde este celular.' })
  const publico = vehiculoPublico(fila)
  if (!fila.enRevision) await avisar(event, 'vehiculo', publico)
  return { ok: true, vehiculo: publico, enRevision: fila.enRevision }
})
