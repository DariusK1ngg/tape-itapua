import { rutaSchema } from '#shared/esquemas'
import { aplicarVoto, distanciaMetros, nuevaRuta, RUTA, rutaVigente } from '#shared/reglas'
import { reportesRuta, votosRuta } from '../db/schema'
import { and, eq, gt, sql as sqlDrizzle } from 'drizzle-orm'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const d = await leerValidado(event, rutaSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'r', { maximo: 15 })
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
    const resultado = await db.transaction(async (tx) => {
      const [actual] = await tx.select().from(reportesRuta).where(eq(reportesRuta.id, existente.id)).for('update')
      if (!actual || actual.oculto || !rutaVigente(actual, ahora)) return null
      const desde = new Date(ahora.getTime() - 3 * 3600_000)
      const [conteo] = await tx
        .select({
          disp: sqlDrizzle<number>`count(*) filter (where ${votosRuta.dispositivo} = ${d.dispositivo})::int`,
          ip: sqlDrizzle<number>`count(*) filter (where ${votosRuta.ipHash} = ${ipHash} and ${votosRuta.voto} = 'sigue')::int`,
        })
        .from(votosRuta)
        .where(and(eq(votosRuta.rutaId, actual.id), gt(votosRuta.creado, desde)))
      const cuentaIp = (conteo?.ip ?? 0) + (actual.ipHash === ipHash ? 1 : 0)
      if (actual.dispositivo === d.dispositivo || (conteo?.disp ?? 0) > 0 || cuentaIp >= 3) {
        return { cambiado: false as const, fila: actual }
      }
      const nuevo = aplicarVoto(actual, 'sigue', ahora)
      await tx.insert(votosRuta).values({ rutaId: actual.id, dispositivo: d.dispositivo, ipHash, voto: 'sigue' })
      const [act] = await tx
        .update(reportesRuta)
        .set({
          actualizado: nuevo.actualizado,
          vence: nuevo.vence,
          confirmaciones: nuevo.confirmaciones,
          ...(!actual.comentario && d.comentario ? { comentario: d.comentario } : {}),
        })
        .where(eq(reportesRuta.id, actual.id))
        .returning()
      return { cambiado: true as const, fila: act! }
    })
    if (resultado) {
      const publico = rutaPublica(resultado.fila)
      if (resultado.cambiado) await avisar(event, 'ruta', publico)
      return { ok: true, unido: true, ruta: publico }
    }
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
