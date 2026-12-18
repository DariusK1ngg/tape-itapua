import { timingSafeEqual } from 'node:crypto'
import { HOGAR } from '#shared/reglas'

function secretoValido(recibido: string, esperado: string): boolean {
  const a = Buffer.from(recibido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

// Corre una vez por día (vercel.json). Mantiene viva la base del plan gratis, limpia contadores viejos
// y borra las fotos cuyo aviso ya no está en el mapa, las pendientes de más de 2 días y todo lo de más de 7 días.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const secreto = process.env.CRON_SECRET
  if (secreto) {
    const auth = getHeader(event, 'authorization') ?? ''
    if (!secretoValido(auth, `Bearer ${secreto}`)) {
      throw createError({ statusCode: 401, statusMessage: 'No autorizado' })
    }
  } else if (!import.meta.dev) {
    throw createError({ statusCode: 503, statusMessage: 'Cron no configurado' })
  } else if (!(await permitir('cron', 3600, 2))) {
    return { ok: true, salteado: true }
  }
  const { sql } = usarDb()
  await sql`delete from limites where ventana < now() - interval '1 day'`
  await sql`update reportes_hogar set telefono = null, contacto = null where telefono is not null and coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) < now()`
  await sql`update vehiculos set telefono = '' where telefono <> '' and vence < now() - interval '48 hours'`
  const viejas = await sql<{ archivo: string }[]>`
    delete from fotos f
    where f.creado < now() - interval '7 days'
      or f.estado = 'rechazada'
      or (f.estado = 'pendiente' and f.creado < now() - interval '2 days')
      or (f.objeto = 'ruta' and not exists(select 1 from reportes_ruta r where r.id = f.objeto_id and r.vence > now() and not r.cerrado and not r.oculto))
      or (f.objeto = 'ayuda' and not exists(select 1 from puntos_ayuda a where a.id = f.objeto_id and a.vence > now() and not a.cerrado and not a.oculto))
      or (f.objeto = 'vehiculo' and not exists(select 1 from vehiculos v where v.id = f.objeto_id and v.vence > now() and not v.oculto))
      or (f.objeto = 'hogar' and not exists(select 1 from reportes_hogar h where h.id = f.objeto_id and coalesce(h.vence, h.creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not h.oculto))
    returning archivo`
  // Las rechazadas ya no tienen archivo: borrar uno que no existe no falla
  if (viejas.length) await borrarFotos(event, viejas.map((f) => f.archivo)).catch((e) => console.warn('Limpieza de fotos', (e as Error).message))
  const [fila] = await sql<{ n: number }[]>`select count(*)::int as n from reportes_ruta where vence > now()`
  return { ok: true, rutasVigentes: fila?.n ?? 0, fotosBorradas: viejas.length }
})
