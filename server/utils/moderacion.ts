import type { H3Event } from 'h3'
import { registroModeracion } from '../db/schema'

export interface Moderador {
  id: string
  email: string
  rol: 'moderador' | 'admin'
  debeCambiarClave: boolean
}

// Cada ruta de /api/mod/* llama a esto: valida la sesión con Supabase Auth y busca el rol en la tabla `roles`.
// Para sumar un moderador alcanza con crear su usuario e insertar una fila en `roles`.
export async function requerirModerador(event: H3Event): Promise<Moderador> {
  setHeader(event, 'Cache-Control', 'no-store')
  const token = getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Iniciá sesión' })
  const cfg = useRuntimeConfig(event)
  const usuario = await $fetch<{ id: string; email: string; user_metadata?: { debe_cambiar_clave?: boolean } }>(
    `${cfg.public.supabaseUrl}/auth/v1/user`,
    {
      headers: { apikey: cfg.public.supabaseAnonKey, Authorization: `Bearer ${token}` },
      timeout: 5000,
    },
  ).catch(() => null)
  if (!usuario?.id) throw createError({ statusCode: 401, statusMessage: 'La sesión venció. Volvé a entrar.' })
  const { sql } = usarDb()
  const [fila] = await sql<{ rol: 'moderador' | 'admin' }[]>`select rol from roles where usuario_id = ${usuario.id}`
  if (!fila) throw createError({ statusCode: 403, statusMessage: 'Tu usuario no tiene permiso de moderación.' })
  return { id: usuario.id, email: usuario.email, rol: fila.rol, debeCambiarClave: Boolean(usuario.user_metadata?.debe_cambiar_clave) }
}

export async function registrar(m: Moderador, accion: string, objeto: string, objetoId: string | number, detalle?: string) {
  const { db } = usarDb()
  await db.insert(registroModeracion).values({ usuarioId: m.id, accion, objeto, objetoId: String(objetoId), detalle: detalle ?? null })
}
