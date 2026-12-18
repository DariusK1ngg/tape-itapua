import type { H3Event } from 'h3'
import { accionModSchema } from '#shared/esquemas'
import type { Moderador } from '../../utils/moderacion'
import { ayudaPublica, hogarPublico, hogarVigente, oficialPublico, rutaPublica, vehiculoPublico } from '../../utils/publico'

const TABLA = {
  vehiculo: 'vehiculos',
  ruta: 'reportes_ruta',
  ayuda: 'puntos_ayuda',
  hogar: 'reportes_hogar',
  riesgo: 'puntos_riesgo',
  oficial: 'avisos_oficiales',
  foto: 'fotos',
} as const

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
  await registrar(m, f.antes === 'aprobada' ? 'quitar' : 'rechazar', 'foto', id)
  enSegundoPlano(event, borrarFotos(event, [f.archivo]).catch((e) => console.warn('No se pudo borrar la foto', (e as Error).message)))
  if (f.antes === 'aprobada') avisar(event, 'foto_fin', { id })
}

// Comentario de un hogar (el id es el del reporte): aprobar lo muestra al tocar la casa; ocultar lo saca y el reporte sigue
async function accionComentario(event: H3Event, m: Moderador, id: number, accion: string) {
  if (accion !== 'aprobar' && accion !== 'ocultar') throw createError({ statusCode: 400, statusMessage: 'Esa acción no corresponde a un comentario' })
  const { sql } = usarDb()
  const nuevo = accion === 'aprobar' ? 'aprobada' : 'rechazada'
  const [c] = await sql<{ dispositivo: string; antes: string }[]>`
    update reportes_hogar set comentario_estado = ${nuevo}
    from (select id, comentario_estado as antes from reportes_hogar where id = ${id}) a
    where reportes_hogar.id = a.id and (reportes_hogar.comentario is not null or reportes_hogar.telefono is not null) and reportes_hogar.comentario_estado <> ${nuevo}
    returning reportes_hogar.dispositivo, a.antes`
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Ese comentario ya fue revisado' })
  await registrar(m, accion === 'aprobar' ? 'aprobar' : c.antes === 'aprobada' ? 'quitar' : 'rechazar', 'comentario', id)
  enSegundoPlano(event, hogarVigente(c.dispositivo).then((h) => h && avisar(event, 'hogar', h)))
}

async function avisarRestaurado(event: H3Event, objeto: Exclude<keyof typeof TABLA, 'foto'>, id: number) {
  const { db } = usarDb()
  const { eq } = await import('drizzle-orm')
  if (objeto === 'ruta') {
    const [r] = await db.select().from(schema.reportesRuta).where(eq(schema.reportesRuta.id, id))
    if (r) await avisar(event, 'ruta', rutaPublica(r))
  } else if (objeto === 'ayuda') {
    const [a] = await db.select().from(schema.puntosAyuda).where(eq(schema.puntosAyuda.id, id))
    if (a) await avisar(event, 'ayuda', ayudaPublica(a))
  } else if (objeto === 'vehiculo') {
    const [v] = await db.select().from(schema.vehiculos).where(eq(schema.vehiculos.id, id))
    if (v) await avisar(event, 'vehiculo', vehiculoPublico(v))
  } else if (objeto === 'hogar') {
    const [h] = await db.select().from(schema.reportesHogar).where(eq(schema.reportesHogar.id, id))
    if (h) await avisar(event, 'hogar', (await hogarVigente(h.dispositivo)) ?? hogarPublico(h))
  } else if (objeto === 'oficial') {
    const [o] = await db.select().from(schema.avisosOficiales).where(eq(schema.avisosOficiales.id, id))
    if (o) await avisar(event, 'oficial', oficialPublico(o))
  } else if (objeto === 'riesgo') {
    const [p] = await db.select().from(schema.puntosRiesgo).where(eq(schema.puntosRiesgo.id, id))
    if (p) await avisar(event, 'riesgo', { id: p.id, nombre: p.nombre, detalle: p.detalle, lat: p.lat, lng: p.lng, d: p.distritoId, ruta: p.ruta, aVerificar: p.aVerificar })
  }
}

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const r = accionModSchema.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 400, statusMessage: r.error.issues[0]?.message ?? 'Datos inválidos' })
  const d = r.data
  if (d.objeto === 'foto') {
    await accionFoto(event, m, d.id, d.accion)
    return { ok: true }
  }
  if (d.objeto === 'comentario') {
    await accionComentario(event, m, d.id, d.accion)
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
    filas = await sql`update vehiculos set en_revision = false, oculto = false where id = ${d.id} returning id`
  } else if (d.accion === 'restaurar') {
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
  if (d.accion === 'ocultar') avisar(event, `${d.objeto}_fin`, { id: d.id })
  else if (d.accion === 'restaurar' || d.accion === 'verificar' || d.accion === 'confirmar') {
    enSegundoPlano(event, avisarRestaurado(event, d.objeto, d.id))
  }
  return { ok: true }
})
