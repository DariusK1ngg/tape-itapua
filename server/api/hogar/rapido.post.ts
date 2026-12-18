import { rapidoSchema } from '#shared/esquemas'
import { reportesHogar } from '../../db/schema'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const d = await leerValidado(event, rapidoSchema)
  if (!d) return { ok: true }
  if (!(await permitir(`rap:${hashIp(event)}`, 600, 40))) {
    throw createError({ statusCode: 429, statusMessage: 'Hay muchos envíos ahora. Probá de nuevo en unos minutos.' })
  }
  const { sql, db } = usarDb()
  const [ultimo] = await sql<(typeof reportesHogar.$inferSelect)[]>`
    select lat, lng, distrito_id as "distritoId", barrio_id as "barrioId", luz, luz_desde as "luzDesde",
      agua, agua_casa as "aguaCasa", senal, operadora
    from reportes_hogar
    where dispositivo = ${d.dispositivo} and (creado > now() - interval '48 hours' or vence > now())
    order by creado desc limit 1`
  if (!ultimo) throw createError({ statusCode: 404, statusMessage: 'Primero mandá un reporte completo de tu casa.' })
  const ipHash = await controlarEnvio(event, d.dispositivo, 'h')

  const nuevo = { ...ultimo }
  if (d.cambio === 'volvio_luz') { nuevo.luz = true; nuevo.luzDesde = null }
  if (d.cambio === 'corto_agua') nuevo.agua = 'no'
  if (d.cambio === 'bajo_agua') nuevo.aguaCasa = 'no'

  const [fila] = await db
    .insert(reportesHogar)
    .values({
      dispositivo: d.dispositivo, ipHash, lat: nuevo.lat, lng: nuevo.lng, distritoId: nuevo.distritoId, barrioId: nuevo.barrioId,
      luz: nuevo.luz, luzDesde: nuevo.luzDesde, agua: nuevo.agua, aguaCasa: nuevo.aguaCasa, senal: nuevo.senal,
      operadora: nuevo.operadora, origen: d.cambio, vence: venceHeredado(d.dispositivo),
    })
    .returning()
  const publico = (await hogarVigente(d.dispositivo)) ?? hogarPublico(fila!)
  await avisar(event, 'hogar', publico)
  return { ok: true, hogar: publico }
})
