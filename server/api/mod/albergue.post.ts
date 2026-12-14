import { albergueSchema } from '#shared/esquemas'
import { HORA } from '#shared/reglas'
import { puntosAyuda } from '../../db/schema'

// Albergues oficiales: solo la moderación, con la fuente. Duran 14 días o hasta que se oculten.
export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const r = albergueSchema.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 400, statusMessage: r.error.issues[0]?.message ?? 'Datos inválidos' })
  const d = r.data
  const lugar = await ubicar(d.lat, d.lng)
  const { db } = usarDb()
  const [fila] = await db.insert(puntosAyuda).values({
    nombre: d.nombre, tipos: ['albergue'], detalle: d.detalle ?? null, lat: d.lat, lng: d.lng, distritoId: lugar.distritoId,
    oficial: true, fuente: d.fuente, fuenteUrl: d.fuenteUrl, vence: new Date(Date.now() + 14 * 24 * HORA),
  }).returning()
  await registrar(m, 'publicar', 'albergue', fila!.id, d.nombre)
  const publico = ayudaPublica(fila!)
  await avisar(event, 'ayuda', publico)
  return { ok: true, ayuda: publico }
})
