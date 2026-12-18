import { riesgoSchema } from '#shared/esquemas'

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const r = riesgoSchema.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 400, statusMessage: r.error.issues[0]?.message ?? 'Datos inválidos' })
  const d = r.data
  const lugar = await ubicar(d.lat, d.lng)
  if (!lugar.distritoId) throw createError({ statusCode: 400, statusMessage: 'Ese punto queda fuera de Itapúa' })
  const { sql } = usarDb()
  // Los de la moderación arrancan en 1000 para no chocar con los que se cargan desde server/datos/riesgo.json
  const [p] = await sql<{ id: number }[]>`
    insert into puntos_riesgo (id, nombre, detalle, lat, lng, distrito_id, fuente, a_verificar)
    select greatest(coalesce(max(id), 0), 999) + 1, ${d.nombre}, ${d.detalle}, ${d.lat}, ${d.lng}, ${lugar.distritoId}, ${d.fuente}, false
    from puntos_riesgo
    returning id`
  await registrar(m, 'publicar', 'riesgo', p!.id, d.nombre)
  const riesgo = {
    id: p!.id, nombre: d.nombre, detalle: d.detalle, lat: d.lat, lng: d.lng, d: lugar.distritoId, ruta: null, fuente: d.fuente, aVerificar: false,
  }
  avisar(event, 'riesgo', {
    id: riesgo.id, nombre: riesgo.nombre, detalle: riesgo.detalle, lat: riesgo.lat, lng: riesgo.lng, d: riesgo.d, ruta: null, aVerificar: false,
  })
  return { ok: true, riesgo }
})
