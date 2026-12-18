import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { votoRutaSchema } from '#shared/esquemas'
import { aplicarVoto, rutaVigente } from '#shared/reglas'
import { reportesRuta, votosRuta } from '../../../db/schema'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const id = z.coerce.number().int().positive().safeParse(getRouterParam(event, 'id'))
  if (!id.success) throw createError({ statusCode: 400, statusMessage: 'Reporte inválido' })
  const d = await leerValidado(event, votoRutaSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'v')
  const { sql, db } = usarDb()

  const [previo] = await sql<{ porDispositivo: boolean; porIp: number }[]>`
    select
      exists(select 1 from votos_ruta where ruta_id = ${id.data} and dispositivo = ${d.dispositivo} and creado > now() - interval '3 hours') as "porDispositivo",
      (select count(*)::int from votos_ruta where ruta_id = ${id.data} and ip_hash = ${ipHash} and voto = ${d.voto} and creado > now() - interval '3 hours') as "porIp"`
  const topeIp = d.voto === 'libre' ? 1 : 3
  if (previo?.porDispositivo || (previo?.porIp ?? 0) >= topeIp) {
    throw createError({ statusCode: 409, statusMessage: 'Ya avisaste sobre este tramo hace poco.' })
  }

  const ahora = new Date()
  const fila = await db.transaction(async (tx) => {
    const [r] = await tx.select().from(reportesRuta).where(eq(reportesRuta.id, id.data)).for('update')
    if (!r || r.oculto || !rutaVigente(r, ahora)) throw createError({ statusCode: 404, statusMessage: 'Este reporte ya no está vigente.' })
    const n = aplicarVoto(r, d.voto, ahora)
    await tx.insert(votosRuta).values({ rutaId: r.id, dispositivo: d.dispositivo, ipHash, voto: d.voto })
    const [act] = await tx
      .update(reportesRuta)
      .set({ actualizado: n.actualizado, vence: n.vence, confirmaciones: n.confirmaciones, libres: n.libres, cerrado: n.cerrado })
      .where(eq(reportesRuta.id, r.id))
      .returning()
    return act!
  })
  const publico = rutaPublica(fila)
  await avisar(event, fila.cerrado ? 'ruta_fin' : 'ruta', fila.cerrado ? { id: fila.id } : publico)
  return { ok: true, cerrado: fila.cerrado, ruta: publico }
})
