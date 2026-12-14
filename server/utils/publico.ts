import { redondearPublico } from '#shared/reglas'
import type { Estado, HogarPublico, RiesgoPublico, RutaPublica } from '#shared/tipos'
import type { reportesHogar, reportesRuta } from '../db/schema'

// El pooler de transacciones puede devolver las fechas como texto
export const fecha = (v: Date | string) => (v instanceof Date ? v : new Date(v))

type FilaHogar = typeof reportesHogar.$inferSelect
type FilaRuta = typeof reportesRuta.$inferSelect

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

export async function leerEstado(): Promise<Estado> {
  const { sql, db } = usarDb()
  const [hogares, rutas, riesgo] = await Promise.all([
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
  ])
  return {
    generado: new Date().toISOString(),
    hogares: hogares.map(hogarPublico),
    rutas: rutas.map(rutaPublica),
    riesgo: riesgo.map(
      (p): RiesgoPublico => ({ id: p.id, nombre: p.nombre, detalle: p.detalle, lat: p.lat, lng: p.lng, d: p.distritoId, ruta: p.ruta, aVerificar: p.aVerificar }),
    ),
  }
}
