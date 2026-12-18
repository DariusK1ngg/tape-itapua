import { HOGAR } from '#shared/reglas'
// Una sola consulta en JSON (como /api/estado): evita 8+ viajes en serie al pooler de Supabase y devuelve `yo` en el mismo pedido.
export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event, { permitirCambioClave: true })
  const yo = { email: m.email, rol: m.rol, debeCambiarClave: m.debeCambiarClave }
  if (m.debeCambiarClave) return { yo, cola: null }

  const { sql } = usarDb()
  const [fila] = await sql<{ c: Record<string, unknown> }[]>`
    select json_build_object(
      'revision', coalesce((select json_agg(x) from (
        select v.id, v.tipo, v.capacidad, v.zona, v.horario, v.contacto, v.telefono, v.denuncias, v.creado, v.renovado, v.vence,
          coalesce(json_agg(json_build_object('motivo', d.motivo, 'detalle', d.detalle, 'creado', d.creado) order by d.creado desc)
            filter (where d.id is not null), '[]') as motivos
        from vehiculos v left join denuncias_vehiculo d on d.vehiculo_id = v.id
        where v.en_revision and not v.oculto
        group by v.id order by v.denuncias desc, v.creado limit 200) x), '[]'),
      'sinVerificar', coalesce((select json_agg(x) from (
        select id, tipo, capacidad, zona, horario, contacto, telefono, denuncias, creado, renovado, vence
        from vehiculos where not verificado and not oculto and not en_revision and vence > now()
        order by creado limit 50) x), '[]'),
      'vehiculos', coalesce((select json_agg(x) from (
        select id, tipo, capacidad, zona, horario, contacto, telefono, lat, lng, verificado, creado, renovado, vence
        from vehiculos where vence > now() and not oculto and not en_revision
        order by verificado desc, renovado desc limit 200) x), '[]'),
      'hogares', coalesce((select json_agg(x) from (
        select id, creado, lat, lng, distrito_id as "distritoId", barrio_id as "barrioId",
          luz, luz_desde as "luzDesde", agua, agua_casa as "aguaCasa", senal, operadora, comentario,
          comentario_estado as "comentarioEstado", telefono, coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) as vence
        from reportes_hogar where coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not oculto
        order by creado desc limit 200) x), '[]'),
      'riesgo', coalesce((select json_agg(x) from (
        select id, nombre, detalle, lat, lng, fuente, a_verificar as "aVerificar"
        from puntos_riesgo where activo order by a_verificar desc, id limit 200) x), '[]'),
      'rutas', coalesce((select json_agg(x) from (
        select id, tipo, comentario, lat, lng, distrito_id as "distritoId", actualizado, vence, confirmaciones, libres
        from reportes_ruta where vence > now() and not cerrado and not oculto
        order by actualizado desc limit 200) x), '[]'),
      'ayuda', coalesce((select json_agg(x) from (
        select id, nombre, tipos::text[] as tipos, detalle, horario, oficial, lat, lng, distrito_id as "distritoId", vence
        from puntos_ayuda where vence > now() and not cerrado and not oculto
        order by oficial desc, vence limit 200) x), '[]'),
      'oficiales', coalesce((select json_agg(x) from (
        select id, tipo, titulo, detalle, fuente, fuente_url as "fuenteUrl", lat, lng, distrito_id as "distritoId", vigente_hasta as "vigenteHasta"
        from avisos_oficiales where activo and vigente_hasta > now()
        order by creado desc limit 200) x), '[]'),
      'registro', coalesce((select json_agg(x) from (
        select creado, accion, objeto, objeto_id as "objetoId", detalle
        from registro_moderacion order by creado desc limit 20) x), '[]'),
      'registroTotal', (select count(*)::int from registro_moderacion),
      'fotos', coalesce((select json_agg(x) from (
        select f.id, f.objeto, f.objeto_id as "objetoId", f.archivo, f.estado, f.creado,
          coalesce(r.distrito_id, h.distrito_id, a.distrito_id) as "distritoId",
          coalesce(r.tipo::text, a.nombre, v.tipo::text) as detalle
        from fotos f
          left join reportes_ruta r on f.objeto = 'ruta' and r.id = f.objeto_id
          left join reportes_hogar h on f.objeto = 'hogar' and h.id = f.objeto_id
          left join puntos_ayuda a on f.objeto = 'ayuda' and a.id = f.objeto_id
          left join vehiculos v on f.objeto = 'vehiculo' and v.id = f.objeto_id
        where f.estado = 'pendiente' or (f.estado = 'aprobada' and f.creado > now() - interval '7 days')
        order by f.estado, f.creado limit 80) x), '[]')
    ) as c`

  const c = fila!.c
  const listaDe = (k: string) => (c[k] as Record<string, unknown>[] | undefined) ?? []
  const normalizarId = (k: string) => listaDe(k).map((x) => ({ ...x, id: Number(x.id) }))

  const listaFotos = listaDe('fotos') as { id: number; objeto: string; objetoId: number; archivo: string; estado: string; creado: string; distritoId: string | null; detalle: string | null }[]
  const firmas = listaFotos.length ? await firmarFotos(event, listaFotos.map((f) => f.archivo), 1800) : new Map<string, string>()
  const fotos = listaFotos.map(({ archivo, ...f }) => ({ ...f, id: Number(f.id), objetoId: Number(f.objetoId), url: firmas.get(archivo) ?? null }))

  const registro = listaDe('registro')
  const cola = {
    revision: normalizarId('revision'),
    sinVerificar: normalizarId('sinVerificar'),
    vehiculos: normalizarId('vehiculos'),
    hogares: normalizarId('hogares'),
    riesgo: normalizarId('riesgo'),
    rutas: normalizarId('rutas'),
    ayuda: normalizarId('ayuda'),
    oficiales: normalizarId('oficiales'),
    registro,
    registroTotal: Number(c.registroTotal ?? registro.length),
    fotos,
  }
  return { yo, cola, ...cola }
})
