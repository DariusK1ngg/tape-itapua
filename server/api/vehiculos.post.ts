import { vehiculoSchema } from '#shared/esquemas'
import { HORA, VEHICULO } from '#shared/reglas'
import { vehiculos } from '../db/schema'

export default defineEventHandler(async (event) => {
  const d = await leerValidado(event, vehiculoSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'vh')
  const { sql, db } = usarDb()
  const [activos] = await sql<{ n: number }[]>`
    select count(*)::int as n from vehiculos where dispositivo = ${d.dispositivo} and vence > now() and not oculto`
  if ((activos?.n ?? 0) >= 3) throw createError({ statusCode: 429, statusMessage: 'Ya tenés 3 vehículos publicados desde este celular.' })
  const ahora = new Date()
  const [fila] = await db
    .insert(vehiculos)
    .values({
      dispositivo: d.dispositivo, ipHash, tipo: d.tipo, capacidad: d.capacidad, zona: d.zona, distritos: d.distritos,
      horario: d.horario, contacto: d.contacto, telefono: d.telefono,
      lat: d.lat !== undefined ? Math.round(d.lat * 1000) / 1000 : null,
      lng: d.lng !== undefined ? Math.round(d.lng * 1000) / 1000 : null,
      creado: ahora, renovado: ahora, vence: new Date(ahora.getTime() + VEHICULO.vidaHoras * HORA),
    })
    .returning()
  const publico = vehiculoPublico(fila!)
  await avisar(event, 'vehiculo', publico)
  return { ok: true, vehiculo: publico }
})
