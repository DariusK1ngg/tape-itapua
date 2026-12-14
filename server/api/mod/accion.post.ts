import { z } from 'zod'

const accionSchema = z.object({
  objeto: z.enum(['vehiculo', 'ruta', 'ayuda', 'riesgo', 'oficial']),
  id: z.number().int().positive(),
  accion: z.enum(['ocultar', 'restaurar', 'verificar', 'confirmar']),
  detalle: z.string().trim().max(200).optional(),
})

const TABLA = { vehiculo: 'vehiculos', ruta: 'reportes_ruta', ayuda: 'puntos_ayuda', riesgo: 'puntos_riesgo', oficial: 'avisos_oficiales' } as const

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const d = accionSchema.parse(await readBody(event))
  const { sql } = usarDb()
  const tabla = sql(TABLA[d.objeto])
  let filas: readonly unknown[] = []

  if (d.accion === 'ocultar') {
    filas = d.objeto === 'riesgo' || d.objeto === 'oficial'
      ? await sql`update ${tabla} set activo = false where id = ${d.id} returning id`
      : await sql`update ${tabla} set oculto = true where id = ${d.id} returning id`
  } else if (d.accion === 'restaurar' && d.objeto === 'vehiculo') {
    // Revisado: vuelve a publicarse y las denuncias quedan en el historial
    filas = await sql`update vehiculos set en_revision = false, oculto = false where id = ${d.id} returning id`
  } else if (d.accion === 'restaurar') {
    // Deshacer un ocultar: vuelve tal como estaba; los clientes lo ven en el próximo refresco completo
    filas = d.objeto === 'riesgo' || d.objeto === 'oficial'
      ? await sql`update ${tabla} set activo = true where id = ${d.id} returning id`
      : await sql`update ${tabla} set oculto = false where id = ${d.id} returning id`
  } else if (d.accion === 'verificar' && d.objeto === 'vehiculo') {
    filas = await sql`update vehiculos set verificado = true where id = ${d.id} returning id`
  } else if (d.accion === 'confirmar' && d.objeto === 'riesgo') {
    filas = await sql`update puntos_riesgo set a_verificar = false where id = ${d.id} returning id`
  } else {
    throw createError({ statusCode: 400, statusMessage: 'Esa acción no corresponde a ese elemento' })
  }
  if (!filas.length) throw createError({ statusCode: 404, statusMessage: 'No se encontró el elemento' })
  await registrar(m, d.accion, d.objeto, d.id, d.detalle)
  if (d.accion === 'ocultar') await avisar(event, `${d.objeto}_fin`, { id: d.id })
  return { ok: true }
})
