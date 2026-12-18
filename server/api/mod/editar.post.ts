import { eq, sql } from 'drizzle-orm'
import { editarModSchema } from '#shared/esquemas'
import { HORA, HOGAR, RUTA } from '#shared/reglas'
import { ayudaPublica, hogarPublico, hogarVigente, oficialPublico, rutaPublica, vehiculoPublico } from '../../utils/publico'

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event)
  const r = editarModSchema.safeParse(await readBody(event))
  if (!r.success) throw createError({ statusCode: 400, statusMessage: r.error.issues[0]?.message ?? 'Datos inválidos' })
  const d = r.data
  const { db } = usarDb()
  const horas = 'horas' in d ? d.horas : undefined
  const hasta = horas ? new Date(Date.now() + horas * HORA) : null
  const detalle = (texto?: string | null) => [texto, horas && `se ve ${horas} h más`].filter(Boolean).join(' · ') || undefined

  if (d.objeto === 'ruta') {
    const [fila] = await db
      .update(schema.reportesRuta)
      .set({
        tipo: d.tipo,
        comentario: d.comentario,
        // Un aviso que pasa a ser choque toma el plazo corto; `tipo` acá es todavía el anterior
        ...(hasta
          ? { vence: hasta }
          : d.tipo === 'choque'
            ? { vence: sql`case when tipo = 'choque' then vence else least(vence, now() + make_interval(hours => ${RUTA.vidaChoqueHoras}::int)) end` }
            : {}),
      })
      .where(eq(schema.reportesRuta.id, d.id))
      .returning()
    if (!fila) throw createError({ statusCode: 404, statusMessage: 'No se encontró el aviso de ruta' })
    await registrar(m, 'editar', 'ruta', d.id, detalle(d.comentario))
    if (!fila.oculto && !fila.cerrado && fila.vence > new Date()) await avisar(event, 'ruta', rutaPublica(fila))
    return { ok: true, item: { id: Number(fila.id), tipo: fila.tipo, comentario: fila.comentario, vence: fila.vence.toISOString() } }
  }

  if (d.objeto === 'ayuda') {
    const [fila] = await db
      .update(schema.puntosAyuda)
      .set({
        nombre: d.nombre, tipos: d.tipos, detalle: d.detalle, horario: d.horario,
        ...(hasta ? { vence: hasta } : {}),
      })
      .where(eq(schema.puntosAyuda.id, d.id))
      .returning()
    if (!fila) throw createError({ statusCode: 404, statusMessage: 'No se encontró el punto de ayuda' })
    await registrar(m, 'editar', 'ayuda', d.id, detalle(d.nombre))
    if (!fila.oculto && !fila.cerrado && fila.vence > new Date()) await avisar(event, 'ayuda', ayudaPublica(fila))
    return { ok: true, item: { id: Number(fila.id), nombre: fila.nombre, tipos: fila.tipos, detalle: fila.detalle, horario: fila.horario, vence: fila.vence.toISOString() } }
  }

  if (d.objeto === 'vehiculo') {
    const [fila] = await db
      .update(schema.vehiculos)
      .set({
        tipo: d.tipo,
        capacidad: d.capacidad,
        zona: d.zona,
        horario: d.horario,
        contacto: d.contacto,
        telefono: d.telefono,
        ...(hasta ? { vence: hasta } : {}),
      })
      .where(eq(schema.vehiculos.id, d.id))
      .returning()
    if (!fila) throw createError({ statusCode: 404, statusMessage: 'No se encontró el vehículo' })
    await registrar(m, 'editar', 'vehiculo', d.id, detalle(`${d.capacidad} · ${d.zona}`))
    if (!fila.oculto && !fila.enRevision && fila.vence > new Date()) await avisar(event, 'vehiculo', vehiculoPublico(fila))
    return {
      ok: true,
      item: {
        id: Number(fila.id),
        tipo: fila.tipo,
        capacidad: fila.capacidad,
        zona: fila.zona,
        horario: fila.horario,
        contacto: fila.contacto,
        telefono: fila.telefono,
        vence: fila.vence.toISOString(),
      },
    }
  }

  if (d.objeto === 'hogar') {
    const [fila] = await db
      .update(schema.reportesHogar)
      .set({
        luz: d.luz,
        luzDesde: d.luz ? null : (d.luzDesde ?? 'hoy'),
        agua: d.agua,
        aguaCasa: d.aguaCasa,
        senal: d.senal,
        operadora: d.operadora,
        comentario: d.comentario,
        ...(d.quitarTelefono ? { telefono: null, contacto: null } : {}),
        // Editar no publica: un comentario sin revisar sigue esperando a que lo aprueben
        comentarioEstado: d.comentario
          ? sql`coalesce(${schema.reportesHogar.comentarioEstado}, 'pendiente')`
          : d.quitarTelefono ? null : sql`case when ${schema.reportesHogar.telefono} is not null then ${schema.reportesHogar.comentarioEstado} end`,
      })
      .where(eq(schema.reportesHogar.id, d.id))
      .returning()
    if (!fila) throw createError({ statusCode: 404, statusMessage: 'No se encontró el reporte de hogar' })
    // Vale para toda la casa: el comentario o el número pueden estar en un reporte anterior del mismo celular
    await Promise.all([
      hasta
        ? db.update(schema.reportesHogar)
            .set({ vence: hasta })
            .where(sql`dispositivo = ${fila.dispositivo} and not oculto and coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now()`)
        : Promise.resolve(),
      registrar(m, 'editar', 'hogar', d.id, detalle()),
    ])
    if (!fila.oculto) {
      enSegundoPlano(event, hogarVigente(fila.dispositivo).then((h) => h && avisar(event, 'hogar', h)))
    }
    return {
      ok: true,
      item: {
        id: Number(fila.id),
        luz: fila.luz,
        luzDesde: fila.luzDesde,
        agua: fila.agua,
        aguaCasa: fila.aguaCasa,
        senal: fila.senal,
        operadora: fila.operadora,
        comentario: fila.comentario,
        comentarioEstado: fila.comentarioEstado,
        telefono: fila.telefono,
        vence: (hasta ?? fila.vence ?? new Date(fila.creado.getTime() + HOGAR.vidaHoras * HORA)).toISOString(),
      },
    }
  }

  if (d.objeto === 'oficial') {
    const [fila] = await db
      .update(schema.avisosOficiales)
      .set({
        tipo: d.tipo,
        titulo: d.titulo,
        detalle: d.detalle,
        fuente: d.fuente,
        fuenteUrl: d.fuenteUrl,
        ...(hasta ? { vigenteHasta: hasta } : {}),
      })
      .where(eq(schema.avisosOficiales.id, d.id))
      .returning()
    if (!fila) throw createError({ statusCode: 404, statusMessage: 'No se encontró el aviso oficial' })
    await registrar(m, 'editar', 'oficial', d.id, detalle(d.titulo))
    if (fila.activo && fila.vigenteHasta > new Date()) await avisar(event, 'oficial', oficialPublico(fila))
    return {
      ok: true,
      item: {
        id: Number(fila.id),
        tipo: fila.tipo,
        titulo: fila.titulo,
        detalle: fila.detalle,
        fuente: fila.fuente,
        fuenteUrl: fila.fuenteUrl,
        vigenteHasta: fila.vigenteHasta.toISOString(),
      },
    }
  }

  const [fila] = await db
    .update(schema.puntosRiesgo)
    .set({ nombre: d.nombre, detalle: d.detalle, fuente: d.fuente })
    .where(eq(schema.puntosRiesgo.id, d.id))
    .returning()
  if (!fila) throw createError({ statusCode: 404, statusMessage: 'No se encontró el punto de riesgo' })
  await registrar(m, 'editar', 'riesgo', d.id, d.nombre)
  if (fila.activo) {
    await avisar(event, 'riesgo', {
      id: fila.id,
      nombre: fila.nombre,
      detalle: fila.detalle,
      lat: fila.lat,
      lng: fila.lng,
      d: fila.distritoId,
      ruta: fila.ruta,
      aVerificar: fila.aVerificar,
    })
  }
  return { ok: true, item: { id: Number(fila.id), nombre: fila.nombre, detalle: fila.detalle, fuente: fila.fuente } }
})
