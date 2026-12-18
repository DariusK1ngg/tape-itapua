import { hogarSchema } from '#shared/esquemas'
import { reportesHogar } from '../db/schema'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const d = await leerValidado(event, hogarSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'h', { maximo: 20 })
  const lugar = await ubicar(d.lat, d.lng)
  const { db } = usarDb()
  const [fila] = await db
    .insert(reportesHogar)
    .values({
      dispositivo: d.dispositivo,
      ipHash,
      lat: Math.round(d.lat * 10_000) / 10_000,
      lng: Math.round(d.lng * 10_000) / 10_000,
      distritoId: lugar.distritoId,
      barrioId: lugar.barrioId,
      luz: d.luz,
      luzDesde: d.luz ? null : (d.luzDesde ?? null),
      agua: d.agua,
      aguaCasa: d.aguaCasa,
      senal: d.senal,
      operadora: d.operadora,
      comentario: d.comentario ?? null,
      comentarioEstado: d.comentario || d.telefono ? 'pendiente' : null,
      vence: venceHeredado(d.dispositivo),
      telefono: d.telefono ?? null,
      contacto: d.telefono ? (d.contacto ?? 'whatsapp') : null,
    })
    .returning()
  const publico = (await hogarVigente(d.dispositivo)) ?? hogarPublico(fila!)
  await avisar(event, 'hogar', publico)
  return { ok: true, hogar: publico }
})
