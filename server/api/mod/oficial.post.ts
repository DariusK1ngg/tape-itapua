import { avisoOficialSchema } from '#shared/esquemas'
import { HORA } from '#shared/reglas'
import { avisosOficiales } from '../../db/schema'

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const r = avisoOficialSchema.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 400, statusMessage: r.error.issues[0]?.message ?? 'Datos inválidos' })
  const d = r.data
  let distritoId = d.distritoId ?? null
  if (!distritoId && d.lat !== undefined && d.lng !== undefined) distritoId = (await ubicar(d.lat, d.lng)).distritoId
  const { db } = usarDb()
  const [fila] = await db.insert(avisosOficiales).values({
    usuarioId: m.id, tipo: d.tipo, titulo: d.titulo, detalle: d.detalle ?? null, fuente: d.fuente, fuenteUrl: d.fuenteUrl,
    lat: d.lat ?? null, lng: d.lng ?? null, distritoId, vigenteHasta: new Date(Date.now() + d.horasVigencia * HORA),
  }).returning()
  await registrar(m, 'publicar', 'oficial', fila!.id, d.titulo)
  const publico = oficialPublico(fila!)
  await avisar(event, 'oficial', publico)
  return { ok: true, oficial: publico }
})
