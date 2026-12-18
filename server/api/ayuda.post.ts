import { ayudaSchema } from '#shared/esquemas'
import { AYUDA, HORA } from '#shared/reglas'
import { puntosAyuda } from '../db/schema'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const d = await leerValidado(event, ayudaSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'a', { maximo: 6 })
  const lugar = await ubicar(d.lat, d.lng)
  const { db } = usarDb()
  const [fila] = await db
    .insert(puntosAyuda)
    .values({
      dispositivo: d.dispositivo, ipHash, nombre: d.nombre, tipos: d.tipos, detalle: d.detalle ?? null, horario: d.horario ?? null,
      lat: Math.round(d.lat * 100_000) / 100_000, lng: Math.round(d.lng * 100_000) / 100_000, distritoId: lugar.distritoId,
      vence: new Date(Date.now() + AYUDA.vidaHoras * HORA),
    })
    .returning()
  const publico = ayudaPublica(fila!)
  await avisar(event, 'ayuda', publico)
  return { ok: true, ayuda: publico }
})
