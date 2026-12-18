import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { denunciaSchema } from '#shared/esquemas'
import { denunciarVehiculo } from '#shared/reglas'
import { denunciasVehiculo, vehiculos } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const id = z.coerce.number().int().positive().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Vehículo inválido' })
  const d = await leerValidado(event, denunciaSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'dn')
  const { sql, db } = usarDb()
  // Una denuncia por celular y otra por IP: así no alcanza un solo celular para ocultar a alguien
  const [previa] = await sql`
    select 1 from denuncias_vehiculo where vehiculo_id = ${id.data} and (dispositivo = ${d.dispositivo} or ip_hash = ${ipHash}) limit 1`
  if (previa) throw createError({ statusCode: 409, statusMessage: 'Ya recibimos tu denuncia sobre este vehículo.' })

  const fila = await db.transaction(async (tx) => {
    const [v] = await tx.select().from(vehiculos).where(eq(vehiculos.id, id.data)).for('update')
    if (!v || v.oculto) throw createError({ statusCode: 404, statusMessage: 'Este vehículo ya no está publicado.' })
    const n = denunciarVehiculo(v)
    await tx.insert(denunciasVehiculo).values({ vehiculoId: v.id, dispositivo: d.dispositivo, ipHash, motivo: d.motivo, detalle: d.detalle ?? null })
    const [act] = await tx.update(vehiculos).set({ denuncias: n.denuncias, enRevision: n.enRevision }).where(eq(vehiculos.id, v.id)).returning()
    return act!
  })
  if (fila.enRevision) await avisar(event, 'vehiculo_fin', { id: fila.id })
  return { ok: true, oculto: fila.enRevision }
})
