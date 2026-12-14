// Cola de trabajo ordenada por prioridad: denuncias, vehículos sin verificar, puntos de riesgo a verificar.
export default defineEventHandler(async (event) => {
  await requerirModerador(event)
  const { sql } = usarDb()
  // En serie a propósito: con el pooler de transacciones, varias consultas en paralelo se pueden trabar
  const revision = await
    sql`
      select v.id, v.tipo, v.capacidad, v.zona, v.horario, v.contacto, v.telefono, v.denuncias, v.creado, v.renovado,
        coalesce(json_agg(json_build_object('motivo', d.motivo, 'detalle', d.detalle, 'creado', d.creado) order by d.creado desc)
          filter (where d.id is not null), '[]') as motivos
      from vehiculos v left join denuncias_vehiculo d on d.vehiculo_id = v.id
      where v.en_revision and not v.oculto
      group by v.id order by v.denuncias desc, v.creado`
  const sinVerificar = await sql`
      select id, tipo, capacidad, zona, horario, contacto, telefono, denuncias, creado, renovado
      from vehiculos where not verificado and not oculto and not en_revision and vence > now()
      order by creado limit 50`
  const riesgo = await sql`select id, nombre, detalle, lat, lng, fuente, a_verificar as "aVerificar" from puntos_riesgo where activo order by a_verificar desc, id`
  const rutas = await sql`
      select id, tipo, comentario, lat, lng, distrito_id as "distritoId", actualizado, confirmaciones, libres
      from reportes_ruta where vence > now() and not cerrado and not oculto order by actualizado desc limit 100`
  const ayuda = await sql`
      select id, nombre, tipos::text[] as tipos, detalle, oficial, lat, lng, distrito_id as "distritoId", vence
      from puntos_ayuda where vence > now() and not cerrado and not oculto order by oficial desc, vence limit 100`
  const oficiales = await sql`
      select id, tipo, titulo, fuente, fuente_url as "fuenteUrl", lat, lng, distrito_id as "distritoId", vigente_hasta as "vigenteHasta"
      from avisos_oficiales where activo and vigente_hasta > now() order by creado desc`
  const registro = await sql`select creado, accion, objeto, objeto_id as "objetoId", detalle from registro_moderacion order by creado desc limit 60`
  return { revision, sinVerificar, riesgo, rutas, ayuda, oficiales, registro }
})
