import type { H3Event } from 'h3'

// Supabase Storage por REST con la clave de servicio (solo en el servidor). Bucket privado: nada se lee sin firma.
const BUCKET = 'fotos'
let bucketListo = false

function conexion(event?: H3Event) {
  const cfg = useRuntimeConfig(event)
  const url = cfg.public.supabaseUrl
  const clave = cfg.supabaseServiceRoleKey
  if (!url || !clave) throw createError({ statusCode: 503, statusMessage: 'Almacenamiento no configurado' })
  return { base: `${url}/storage/v1`, headers: { apikey: clave, Authorization: `Bearer ${clave}` } }
}

// El bucket se crea solo la primera vez; si ya existe, Storage responde 409 y se sigue
async function asegurarBucket(event: H3Event) {
  if (bucketListo) return
  const { base, headers } = conexion(event)
  try {
    await $fetch(`${base}/bucket`, {
      method: 'POST',
      headers,
      body: { id: BUCKET, name: BUCKET, public: false, file_size_limit: 600_000, allowed_mime_types: ['image/webp', 'image/jpeg'] },
    })
  } catch (e) {
    const estado = (e as { statusCode?: number; data?: { statusCode?: string } }).statusCode
    const codigo = (e as { data?: { statusCode?: string; error?: string } }).data
    if (estado !== 409 && codigo?.statusCode !== '409' && codigo?.error !== 'Duplicate') throw e
  }
  bucketListo = true
}

export async function guardarFoto(event: H3Event, archivo: string, datos: Uint8Array, tipo: string) {
  await asegurarBucket(event)
  const { base, headers } = conexion(event)
  await $fetch(`${base}/object/${BUCKET}/${archivo}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': tipo, 'cache-control': '3600', 'x-upsert': 'false' },
    body: datos,
  })
}

export async function borrarFotos(event: H3Event | undefined, archivos: string[]) {
  if (!archivos.length) return
  const { base, headers } = conexion(event)
  await $fetch(`${base}/object/${BUCKET}`, { method: 'DELETE', headers, body: { prefixes: archivos } })
}

// Enlaces firmados de corta duración: para la moderación (pendientes) y para servir las aprobadas
export async function firmarFotos(event: H3Event, archivos: string[], segundos: number): Promise<Map<string, string>> {
  if (!archivos.length) return new Map()
  const { base, headers } = conexion(event)
  const r = await $fetch<{ path: string | null; signedURL: string | null; error: string | null }[]>(`${base}/object/sign/${BUCKET}`, {
    method: 'POST',
    headers,
    body: { expiresIn: segundos, paths: archivos },
  })
  return new Map(r.filter((x) => x.path && x.signedURL).map((x) => [x.path!, `${base}${x.signedURL}`]))
}
