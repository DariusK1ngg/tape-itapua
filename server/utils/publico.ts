import { AYUDA, HORA, redondearPublico } from '#shared/reglas'
import type { AyudaPublica, Estado, HogarPublico, OficialPublico, RiesgoPublico, RutaPublica, VehiculoPublico } from '#shared/tipos'
import type { avisosOficiales, puntosAyuda, reportesHogar, reportesRuta, vehiculos } from '../db/schema'

// El pooler de transacciones puede devolver las fechas y los números como texto
export const fecha = (v: Date | string) => (v instanceof Date ? v : new Date(v))
const num = (v: number | string | null) => (v === null ? null : Number(v))

type FilaHogar = typeof reportesHogar.$inferSelect
type FilaRuta = typeof reportesRuta.$inferSelect
type FilaAyuda = typeof puntosAyuda.$inferSelect
type FilaVehiculo = typeof vehiculos.$inferSelect
type FilaOficial = typeof avisosOficiales.$inferSelect

export function hogarPublico(r: FilaHogar): HogarPublico {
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
  }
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
    // Última confirmación: cada "sigue" corre el vencimiento 48 h hacia adelante
    confirmado: new Date(fecha(p.vence).getTime() - AYUDA.vidaHoras * HORA).toISOString(),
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

export async function leerEstado(): Promise<Estado> {
  const { sql, db } = usarDb()
  const [hogares, rutas, riesgo, ayuda, autos, oficiales] = await Promise.all([
    sql<FilaHogar[]>`
      select distinct on (dispositivo) id, creado, lat, lng, distrito_id as "distritoId", barrio_id as "barrioId", luz,
        luz_desde as "luzDesde", agua, agua_casa as "aguaCasa", senal, operadora
      from reportes_hogar
      where creado > now() - interval '24 hours' and not oculto
      order by dispositivo, creado desc`,
    sql<FilaRuta[]>`
      select id, tipo, lat, lng, distrito_id as "distritoId", comentario, creado, actualizado, vence,
        confirmaciones, libres, riesgo_id as "riesgoId"
      from reportes_ruta
      where vence > now() and not cerrado and not oculto
      order by actualizado desc
      limit 1000`,
    db.query.puntosRiesgo.findMany({ where: (p, { eq }) => eq(p.activo, true) }),
    sql<FilaAyuda[]>`
      select id, nombre, tipos::text[] as tipos, detalle, horario, lat, lng, distrito_id as "distritoId", oficial, fuente,
        fuente_url as "fuenteUrl", creado, vence, confirmaciones, no_esta as "noEsta"
      from puntos_ayuda
      where vence > now() and not cerrado and not oculto
      limit 1000`,
    // Columnas elegidas a mano: el teléfono no se lee acá
    sql<FilaVehiculo[]>`
      select id, tipo, capacidad, zona, distritos, horario, contacto, lat, lng, verificado, renovado, vence
      from vehiculos
      where vence > now() and not oculto and not en_revision
      order by verificado desc, renovado desc
      limit 1000`,
    sql<FilaOficial[]>`
      select id, tipo, titulo, detalle, fuente, fuente_url as "fuenteUrl", lat, lng, distrito_id as "distritoId", creado,
        vigente_hasta as "vigenteHasta"
      from avisos_oficiales
      where activo and vigente_hasta > now()
      order by creado desc
      limit 200`,
  ])
  return {
    generado: new Date().toISOString(),
    hogares: hogares.map(hogarPublico),
    rutas: rutas.map(rutaPublica),
    riesgo: riesgo.map(
      (p): RiesgoPublico => ({ id: p.id, nombre: p.nombre, detalle: p.detalle, lat: p.lat, lng: p.lng, d: p.distritoId, ruta: p.ruta, aVerificar: p.aVerificar }),
    ),
    ayuda: ayuda.map(ayudaPublica),
    vehiculos: autos.map(vehiculoPublico),
    oficiales: oficiales.map(oficialPublico),
  }
}
