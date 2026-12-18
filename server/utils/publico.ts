import { sql as sqlDrizzle } from 'drizzle-orm'
import { HOGAR, redondearPublico } from '#shared/reglas'
import type { AyudaPublica, Estado, FotoPublica, HogarPublico, OficialPublico, RiesgoPublico, RutaPublica, VehiculoPublico } from '#shared/tipos'
import type { avisosOficiales, puntosAyuda, reportesHogar, reportesRuta, vehiculos } from '../db/schema'

// El pooler de transacciones puede devolver las fechas y los números como texto
export const fecha = (v: Date | string) => (v instanceof Date ? v : new Date(v))
const num = (v: number | string | null) => (v === null ? null : Number(v))

type FilaHogar = typeof reportesHogar.$inferSelect
type FilaRuta = typeof reportesRuta.$inferSelect
type FilaAyuda = typeof puntosAyuda.$inferSelect
type FilaVehiculo = typeof vehiculos.$inferSelect
type FilaOficial = typeof avisosOficiales.$inferSelect

type ComentarioAprobado = { texto: string | null; contacto: 'whatsapp' | 'llamada' | null }

// `aprobado` va solo si lo aprobó la moderación: la fila trae el comentario sin revisar y nunca se copia de ahí
export function hogarPublico(r: FilaHogar, aprobado?: ComentarioAprobado | null): HogarPublico {
  return {
    id: Number(r.id),
    t: fecha(r.creado).toISOString(),
    lat: redondearPublico(Number(r.lat)),
    lng: redondearPublico(Number(r.lng)),
    d: r.distritoId,
    b: r.barrioId,
    luz: r.luz,
    luzDesde: r.luzDesde,
    agua: r.agua,
    aguaCasa: r.aguaCasa,
    senal: r.senal,
    op: r.operadora,
    ...(aprobado?.texto ? { comentario: aprobado.texto } : {}),
    ...(aprobado?.contacto ? { contacto: aprobado.contacto } : {}),
  }
}

// Último comentario aprobado y vigente del mismo celular: así un "volvió la luz" no borra lo que contó antes
// La consulta de afuera tiene que llamar `h` a reportes_hogar
const comentarioAprobado = (sql: ReturnType<typeof usarDb>['sql']) => sql`(
  select json_build_object('texto', c.comentario, 'contacto', case when c.telefono is not null then c.contacto end)
  from reportes_hogar c
  where c.dispositivo = h.dispositivo and c.comentario_estado = 'aprobada' and not c.oculto
    and coalesce(c.vence, c.creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now()
  order by c.creado desc limit 1)`

// Si la moderación extendió la casa, lo que mande después ese celular dura lo mismo. Si no, queda null (el plazo normal).
export const venceHeredado = (dispositivo: string) => sqlDrizzle`(
  select max(vence) from reportes_hogar
  where dispositivo = ${dispositivo} and not oculto and vence > now() + make_interval(hours => ${HOGAR.vidaHoras}::int))`

// Cómo se ve ahora en el mapa la casa de un celular, para avisar por Realtime
export async function hogarVigente(dispositivo: string): Promise<HogarPublico | null> {
  const { sql } = usarDb()
  const [h] = await sql<(FilaHogar & { comentarioPublico: ComentarioAprobado | null })[]>`
    select h.id, h.creado, h.lat, h.lng, h.distrito_id as "distritoId", h.barrio_id as "barrioId", h.luz, h.luz_desde as "luzDesde",
      h.agua, h.agua_casa as "aguaCasa", h.senal, h.operadora, ${comentarioAprobado(sql)} as "comentarioPublico"
    from reportes_hogar h
    where h.dispositivo = ${dispositivo} and coalesce(h.vence, h.creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not h.oculto
    order by h.creado desc limit 1`
  return h ? hogarPublico(h, h.comentarioPublico) : null
}

export function rutaPublica(r: FilaRuta): RutaPublica {
  return {
    id: Number(r.id),
    tipo: r.tipo,
    lat: Number(r.lat),
    lng: Number(r.lng),
    d: r.distritoId,
    comentario: r.comentario,
    creado: fecha(r.creado).toISOString(),
    actualizado: fecha(r.actualizado).toISOString(),
    vence: fecha(r.vence).toISOString(),
    confirmaciones: Number(r.confirmaciones),
    libres: Number(r.libres),
    riesgoId: r.riesgoId,
  }
}

export function ayudaPublica(p: FilaAyuda): AyudaPublica {
  return {
    id: Number(p.id),
    nombre: p.nombre,
    tipos: typeof p.tipos === 'string' ? (String(p.tipos).replace(/[{}]/g, '').split(',') as FilaAyuda['tipos']) : p.tipos,
    detalle: p.detalle,
    horario: p.horario,
    lat: Number(p.lat),
    lng: Number(p.lng),
    d: p.distritoId,
    oficial: p.oficial,
    fuente: p.fuente,
    fuenteUrl: p.fuenteUrl,
    // Última confirmación; sin ninguna, el día que se cargó
    confirmado: fecha(p.confirmado ?? p.creado).toISOString(),
    vence: fecha(p.vence).toISOString(),
    confirmaciones: Number(p.confirmaciones),
    noEsta: Number(p.noEsta),
  }
}

// Nunca incluye teléfono ni dispositivo. La base del vehículo sale a ~1 km.
export function vehiculoPublico(v: FilaVehiculo): VehiculoPublico {
  const r2 = (x: number | string | null) => (x === null ? null : Math.round(Number(x) * 100) / 100)
  return {
    id: Number(v.id),
    tipo: v.tipo,
    capacidad: v.capacidad,
    zona: v.zona,
    distritos: typeof v.distritos === 'string' ? String(v.distritos).replace(/[{}]/g, '').split(',') : v.distritos,
    horario: v.horario,
    contacto: v.contacto,
    lat: r2(v.lat),
    lng: r2(v.lng),
    verificado: v.verificado,
    renovado: fecha(v.renovado).toISOString(),
    vence: fecha(v.vence).toISOString(),
  }
}

export function oficialPublico(o: FilaOficial): OficialPublico {
  return {
    id: Number(o.id),
    tipo: o.tipo,
    titulo: o.titulo,
    detalle: o.detalle,
    fuente: o.fuente,
    fuenteUrl: o.fuenteUrl,
    lat: num(o.lat),
    lng: num(o.lng),
    d: o.distritoId,
    creado: fecha(o.creado).toISOString(),
    vigenteHasta: fecha(o.vigenteHasta).toISOString(),
  }
}

// Una sola consulta que arma todo el estado en JSON. Con el pooler de transacciones de Supabase
// es más seguro que varias consultas en paralelo sobre pocas conexiones.
export async function leerEstado(): Promise<Estado> {
  // Solo en desarrollo y sin base: un estado de prueba guardado en un archivo, para revisar las páginas
  if (import.meta.dev && process.env.TAPE_ESTADO_PRUEBA) {
    const { readFile } = await import('node:fs/promises')
    return { ...JSON.parse(await readFile(process.env.TAPE_ESTADO_PRUEBA, 'utf8')), generado: new Date().toISOString() }
  }
  const { sql } = usarDb()
  const [fila] = await sql<{ e: Record<string, unknown[]> }[]>`
    select json_build_object(
      'hogares', coalesce((select json_agg(x) from (
        select h.id, h.creado, h.lat, h.lng, h."distritoId", h."barrioId", h.luz, h."luzDesde", h.agua, h."aguaCasa", h.senal, h.operadora,
          ${comentarioAprobado(sql)} as "comentarioPublico"
        from (
          select distinct on (dispositivo) id, dispositivo, creado, lat, lng, distrito_id as "distritoId", barrio_id as "barrioId", luz,
            luz_desde as "luzDesde", agua, agua_casa as "aguaCasa", senal, operadora
          from reportes_hogar
          where coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not oculto
          order by dispositivo, creado desc) h
        order by h.creado desc limit 5000) x), '[]'),
      'rutas', coalesce((select json_agg(x) from (
        select id, tipo, lat, lng, distrito_id as "distritoId", comentario, creado, actualizado, vence,
          confirmaciones, libres, riesgo_id as "riesgoId"
        from reportes_ruta
        where vence > now() and not cerrado and not oculto
        order by actualizado desc limit 1000) x), '[]'),
      'riesgo', coalesce((select json_agg(x) from (
        select id, nombre, detalle, lat, lng, distrito_id as "distritoId", ruta, a_verificar as "aVerificar"
        from puntos_riesgo where activo order by id) x), '[]'),
      'ayuda', coalesce((select json_agg(x) from (
        select id, nombre, tipos, detalle, horario, lat, lng, distrito_id as "distritoId", oficial, fuente,
          fuente_url as "fuenteUrl", creado, vence, confirmado, confirmaciones, no_esta as "noEsta"
        from puntos_ayuda
        where vence > now() and not cerrado and not oculto limit 1000) x), '[]'),
      -- Columnas elegidas a mano: el teléfono no se lee acá
      'vehiculos', coalesce((select json_agg(x) from (
        select id, tipo, capacidad, zona, distritos, horario, contacto, lat, lng, verificado, renovado, vence
        from vehiculos
        where vence > now() and not oculto and not en_revision
        order by verificado desc, renovado desc limit 1000) x), '[]'),
      'oficiales', coalesce((select json_agg(x) from (
        select id, tipo, titulo, detalle, fuente, fuente_url as "fuenteUrl", lat, lng, distrito_id as "distritoId", creado,
          vigente_hasta as "vigenteHasta"
        from avisos_oficiales
        where activo and vigente_hasta > now()
        order by creado desc limit 200) x), '[]'),
      'fotos', coalesce((select json_agg(x) from (
        select id, objeto as o, objeto_id as oid from fotos
        where estado = 'aprobada' and creado > now() - interval '7 days'
        order by creado desc limit 500) x), '[]')
    ) as e`
  const e = fila!.e
  type Riesgo = { id: number; nombre: string; detalle: string; lat: number; lng: number; distritoId: string; ruta: string | null; aVerificar: boolean }
  return {
    generado: new Date().toISOString(),
    hogares: (e.hogares as (FilaHogar & { comentarioPublico: ComentarioAprobado | null })[]).map((h) => hogarPublico(h, h.comentarioPublico)),
    rutas: (e.rutas as FilaRuta[]).map(rutaPublica),
    riesgo: (e.riesgo as Riesgo[]).map(
      (p): RiesgoPublico => ({ id: p.id, nombre: p.nombre, detalle: p.detalle, lat: p.lat, lng: p.lng, d: p.distritoId, ruta: p.ruta, aVerificar: p.aVerificar }),
    ),
    ayuda: (e.ayuda as FilaAyuda[]).map(ayudaPublica),
    vehiculos: (e.vehiculos as FilaVehiculo[]).map(vehiculoPublico),
    oficiales: (e.oficiales as FilaOficial[]).map(oficialPublico),
    fotos: (e.fotos as FotoPublica[]).map((f) => ({ id: Number(f.id), o: f.o, oid: Number(f.oid) })),
  }
}
