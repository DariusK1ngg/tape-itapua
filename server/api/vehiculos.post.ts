import { vehiculoSchema } from '#shared/esquemas'
import { HORA, VEHICULO } from '#shared/reglas'
import { vehiculos } from '../db/schema'

export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)
  const d = await leerValidado(event, vehiculoSchema)
  if (!d) return { ok: true }
  const ipHash = await controlarEnvio(event, d.dispositivo, 'vh')
  const { sql, db } = usarDb()
  const [activos] = await sql<{ porCelular: number; porIp: number }[]>`
    select
      count(*) filter (where dispositivo = ${d.dispositivo})::int as "porCelular",
      count(*) filter (where ip_hash = ${ipHash})::int as "porIp"
    from vehiculos where vence > now() and not oculto`
  if ((activos?.porCelular ?? 0) >= 3) throw createError({ statusCode: 429, statusMessage: 'Ya tenés 3 vehículos publicados desde este celular.' })
  if ((activos?.porIp ?? 0) >= 6) throw createError({ statusCode: 429, statusMessage: 'Ya hay muchos vehículos publicados desde esta conexión.' })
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
