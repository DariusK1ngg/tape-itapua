import { sql as sqlDrizzle } from 'drizzle-orm'
import { HOGAR } from '#shared/reglas'
import { randomUUID } from 'node:crypto'
import { fotoSchema } from '#shared/esquemas'
import { FOTO, limpiarJpeg, limpiarWebp, tipoDeImagen } from '#shared/foto'
import { fotos } from '../../db/schema'

const MAX_BODY_BYTES = FOTO.maxBytes + 64_000

// Foto de un vecino para un aviso. Queda pendiente: nadie la ve hasta que la apruebe la moderación.
export default defineEventHandler(async (event) => {
  verificarOrigenPublico(event)

  const contentLength = Number(getHeader(event, 'content-length') ?? 0)
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    throw createError({ statusCode: 413, statusMessage: 'La foto es muy pesada' })
  }

  const ipHash = hashIp(event)
  const [porIp, global] = await permitirVarios([
    { clave: `fi:${ipHash}`, segundos: 600, maximo: 30 },
    { clave: 'fg', segundos: 60, maximo: 120 },
  ])
  if (!porIp || !global) throw createError({ statusCode: 429, statusMessage: 'Hay muchas fotos llegando ahora. Probá de nuevo en unos minutos.' })

  const partes = await readMultipartFormData(event)
  if (!partes) throw createError({ statusCode: 400, statusMessage: 'Falta la foto' })
  const campo = (nombre: string) => partes.find((p) => p.name === nombre && !p.filename)?.data.toString('utf8')
  if (campo('web')) return { ok: true }

  const d = fotoSchema.safeParse({ dispositivo: campo('dispositivo'), objeto: campo('objeto'), id: campo('id') })
  if (!d.success) throw createError({ statusCode: 400, statusMessage: 'Datos inválidos' })
  const { dispositivo, objeto, id } = d.data

  if (!(await permitir(`f:${dispositivo}`, 600, 5))) {
    throw createError({ statusCode: 429, statusMessage: 'Ya mandaste varias fotos. Probá de nuevo en unos minutos.' })
  }

  const original = partes.find((p) => p.name === 'foto' && p.filename)?.data
  if (!original?.length) throw createError({ statusCode: 400, statusMessage: 'Falta la foto' })
  if (original.length > FOTO.maxBytes) throw createError({ statusCode: 413, statusMessage: 'La foto es muy pesada' })
  const bytes = new Uint8Array(original)
  const tipo = tipoDeImagen(bytes)
  if (!tipo) throw createError({ statusCode: 415, statusMessage: 'Solo se aceptan fotos JPG o WebP' })
  let limpia: Uint8Array
  try {
    limpia = tipo === 'jpeg' ? limpiarJpeg(bytes) : limpiarWebp(bytes)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'No se pudo leer la foto' })
  }

  // El aviso tiene que seguir vigente. La casa y el vehículo, además, solo los puede ilustrar quien los cargó.
  const { sql, db } = usarDb()
  const vivo = {
    ruta: sql`exists(select 1 from reportes_ruta where id = ${id} and vence > now() and not cerrado and not oculto)`,
    hogar: sql`exists(select 1 from reportes_hogar where id = ${id} and dispositivo = ${dispositivo} and coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not oculto)`,
    ayuda: sql`exists(select 1 from puntos_ayuda where id = ${id} and vence > now() and not cerrado and not oculto)`,
    vehiculo: sql`exists(select 1 from vehiculos where id = ${id} and dispositivo = ${dispositivo} and vence > now() and not oculto)`,
  }[objeto]
  const [fila] = await sql<{ vivo: boolean; n: number }[]>`
    select ${vivo} as vivo,
      (select count(*)::int from fotos where objeto = ${objeto}::objeto_foto and objeto_id = ${id} and estado <> 'rechazada') as n`
  if (!fila?.vivo) throw createError({ statusCode: 404, statusMessage: 'Ese aviso ya no está en el mapa' })
  if (fila.n >= FOTO.porObjeto) throw createError({ statusCode: 409, statusMessage: 'Este aviso ya tiene suficientes fotos' })

  const archivo = `${objeto}/${randomUUID()}.${tipo === 'jpeg' ? 'jpg' : 'webp'}`
  await guardarFoto(event, archivo, limpia, tipo === 'jpeg' ? 'image/jpeg' : 'image/webp')
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sqlDrizzle`select pg_advisory_xact_lock(hashtext(${`foto:${objeto}:${id}`}))`)
      const vivoTx = {
        ruta: sqlDrizzle`exists(select 1 from reportes_ruta where id = ${id} and vence > now() and not cerrado and not oculto)`,
        hogar: sqlDrizzle`exists(select 1 from reportes_hogar where id = ${id} and dispositivo = ${dispositivo} and coalesce(vence, creado + make_interval(hours => ${HOGAR.vidaHoras}::int)) > now() and not oculto)`,
        ayuda: sqlDrizzle`exists(select 1 from puntos_ayuda where id = ${id} and vence > now() and not cerrado and not oculto)`,
        vehiculo: sqlDrizzle`exists(select 1 from vehiculos where id = ${id} and dispositivo = ${dispositivo} and vence > now() and not oculto)`,
      }[objeto]
      const res = await tx.execute<{ vivo: boolean; n: number }>(sqlDrizzle`
        select ${vivoTx} as vivo,
          (select count(*)::int from fotos where objeto = ${objeto}::objeto_foto and objeto_id = ${id} and estado <> 'rechazada') as n`)
      const actual = res[0]
      if (!actual?.vivo) throw createError({ statusCode: 404, statusMessage: 'Ese aviso ya no está en el mapa' })
      if (actual.n >= FOTO.porObjeto) throw createError({ statusCode: 409, statusMessage: 'Este aviso ya tiene suficientes fotos' })
      await tx.insert(fotos).values({ objeto, objetoId: id, dispositivo, ipHash, archivo, bytes: limpia.length })
    })
  } catch (e) {
    await borrarFotos(event, [archivo]).catch(() => {})
    throw e
  }
  return { ok: true, pendiente: true }
})
