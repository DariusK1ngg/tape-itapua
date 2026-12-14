import type { H3Event } from 'h3'
import type { Moderador } from '../../utils/moderacion'
import { z } from 'zod'

const accionSchema = z.object({
  objeto: z.enum(['vehiculo', 'ruta', 'ayuda', 'riesgo', 'oficial', 'foto']),
  id: z.number().int().positive(),
  accion: z.enum(['ocultar', 'restaurar', 'verificar', 'confirmar', 'aprobar']),
  detalle: z.string().trim().max(200).optional(),
})

const TABLA = { vehiculo: 'vehiculos', ruta: 'reportes_ruta', ayuda: 'puntos_ayuda', riesgo: 'puntos_riesgo', oficial: 'avisos_oficiales', foto: 'fotos' } as const

// Fotos: aprobar la publica; ocultar (rechazar o quitar) borra el archivo al momento. No hay deshacer.
async function accionFoto(event: H3Event, m: Moderador, id: number, accion: string) {
  const { sql } = usarDb()
  if (accion === 'aprobar') {
    const [f] = await sql<{ id: number; o: string; oid: number }[]>`
      update fotos set estado = 'aprobada', revisado = now(), revisor = ${m.id}
      where id = ${id} and estado = 'pendiente' returning id, objeto as o, objeto_id as oid`
    if (!f) throw createError({ statusCode: 404, statusMessage: 'Esa foto ya fue revisada' })
    await registrar(m, 'aprobar', 'foto', id)
    await avisar(event, 'foto', { id: Number(f.id), o: f.o, oid: Number(f.oid) })
    return
  }
  if (accion !== 'ocultar') throw createError({ statusCode: 400, statusMessage: 'Esa acción no corresponde a una foto' })
  const [f] = await sql<{ archivo: string; antes: string }[]>`
    update fotos set estado = 'rechazada', revisado = now(), revisor = ${m.id}
    from (select id, estado as antes from fotos where id = ${id}) a
    where fotos.id = a.id and fotos.estado <> 'rechazada' returning archivo, a.antes`
  if (!f) throw createError({ statusCode: 404, statusMessage: 'Esa foto ya no está' })
  await borrarFotos(event, [f.archivo]).catch((e) => console.warn('No se pudo borrar la foto', (e as Error).message))
  await registrar(m, f.antes === 'aprobada' ? 'quitar' : 'rechazar', 'foto', id)
  if (f.antes === 'aprobada') await avisar(event, 'foto_fin', { id })
}

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const d = accionSchema.parse(await readBody(event))
  if (d.objeto === 'foto') {
    await accionFoto(event, m, d.id, d.accion)
    return { ok: true }
  }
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
