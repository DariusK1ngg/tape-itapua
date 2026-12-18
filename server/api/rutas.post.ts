import { rutaSchema } from '#shared/esquemas'
import { aplicarVoto, distanciaMetros, nuevaRuta, RUTA } from '#shared/reglas'
import { reportesRuta, votosRuta } from '../db/schema'
import { eq } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  const d = await leerValidado(event, rutaSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'r')
  const { sql, db } = usarDb()
  const ahora = new Date()

  // Si ya hay un reporte vigente del mismo tipo a menos de 250 m, se suma como confirmación
  const margen = 0.004
  const cercanos = await sql<(typeof reportesRuta.$inferSelect)[]>`
    select id, tipo, lat, lng, actualizado, vence, confirmaciones, libres, cerrado
    from reportes_ruta
    where tipo = ${d.tipo} and vence > now() and not cerrado and not oculto
      and lat between ${d.lat - margen} and ${d.lat + margen} and lng between ${d.lng - margen} and ${d.lng + margen}`
  const existente = cercanos
    .map((r) => ({ ...r, actualizado: fecha(r.actualizado), vence: fecha(r.vence) }))
    .map((r) => ({ r, m: distanciaMetros([r.lat, r.lng], [d.lat, d.lng]) }))
    .filter((x) => x.m <= RUTA.radioUnirMetros)
    .sort((a, b) => a.m - b.m)[0]?.r

  if (existente) {
    const [yaAvisado] = await sql`
      select 1 from reportes_ruta where id = ${existente.id} and dispositivo = ${d.dispositivo}
      union all
      select 1 from votos_ruta where ruta_id = ${existente.id} and dispositivo = ${d.dispositivo} and creado > now() - interval '3 hours'
      limit 1`
    if (yaAvisado) {
      const [actual] = await db.select().from(reportesRuta).where(eq(reportesRuta.id, existente.id))
      return { ok: true, unido: true, ruta: rutaPublica(actual!) }
    }
    const nuevo = aplicarVoto(existente, 'sigue', ahora)
    const [fila] = await db.transaction(async (tx) => {
      await tx.insert(votosRuta).values({ rutaId: existente.id, dispositivo: d.dispositivo, ipHash, voto: 'sigue' })
      return tx
        .update(reportesRuta)
        .set({
          actualizado: nuevo.actualizado, vence: nuevo.vence, confirmaciones: nuevo.confirmaciones,
          ...(d.comentario ? { comentario: d.comentario } : {}),
        })
        .where(eq(reportesRuta.id, existente.id))
        .returning()
    })
    const publico = rutaPublica(fila!)
    await avisar(event, 'ruta', publico)
    return { ok: true, unido: true, ruta: publico }
  }

  const lugar = await ubicar(d.lat, d.lng)
  const riesgo = await sql<{ id: number; lat: number; lng: number }[]>`select id, lat, lng from puntos_riesgo where activo`
  const cerca = riesgo.find((p) => distanciaMetros([p.lat, p.lng], [d.lat, d.lng]) < 500)
  const base = nuevaRuta(ahora, d.tipo)
  const [fila] = await db
    .insert(reportesRuta)
    .values({
      dispositivo: d.dispositivo, ipHash, tipo: d.tipo,
      lat: Math.round(d.lat * 100_000) / 100_000, lng: Math.round(d.lng * 100_000) / 100_000,
      distritoId: lugar.distritoId, comentario: d.comentario ?? null,
      creado: ahora, actualizado: base.actualizado, vence: base.vence, riesgoId: cerca?.id ?? null,
    })
    .returning()
  const publico = rutaPublica(fila!)
  await avisar(event, 'ruta', publico)
  return { ok: true, unido: false, ruta: publico }
})
