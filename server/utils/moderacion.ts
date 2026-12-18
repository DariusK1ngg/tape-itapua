import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'
import { registroModeracion } from '../db/schema'

export interface Moderador {
  id: string
  email: string
  rol: 'moderador' | 'admin'
  debeCambiarClave: boolean
  token: string
}

export interface UsuarioAuthRemoto {
  id: string
  email: string
  user_metadata?: { debe_cambiar_clave?: boolean }
  app_metadata?: { debe_cambiar_clave?: boolean }
}

const COOKIE_AT = 'tape_at'
const COOKIE_RT = 'tape_rt'
const TTL_CACHE_MS = 45_000
const MAX_CACHE = 100

interface EntradaCache {
  id: string
  email: string
  debeCambiarClave: boolean
  hasta: number
}

const cacheUsuarios = new Map<string, EntradaCache>()

const claveCache = (token: string) => createHash('sha256').update(token).digest('hex')

export function invalidarCacheToken(token: string | undefined | null) {
  if (token) cacheUsuarios.delete(claveCache(token))
}

function cookieOpciones(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: !import.meta.dev,
    path: '/api/mod',
    maxAge,
  }
}

export function guardarCookiesSesion(event: H3Event, s: { accessToken: string; refreshToken: string; expiresIn?: number }) {
  const vidaAt = Math.max(60, Math.min(Number(s.expiresIn) || 3600, 86_400))
  setCookie(event, COOKIE_AT, s.accessToken, cookieOpciones(vidaAt))
  setCookie(event, COOKIE_RT, s.refreshToken, cookieOpciones(60 * 60 * 24 * 30))
}

export function limpiarCookiesSesion(event: H3Event) {
  deleteCookie(event, COOKIE_AT, { path: '/api/mod' })
  deleteCookie(event, COOKIE_RT, { path: '/api/mod' })
}

export function leerTokenCookie(event: H3Event): string | undefined {
  return getCookie(event, COOKIE_AT)
}

export function leerRefreshCookie(event: H3Event): string | undefined {
  return getCookie(event, COOKIE_RT)
}

// Anti-CSRF para pedidos mutantes de moderación: bloquea peticiones cross-site y exige cabecera propia.
export function verificarOrigenMod(event: H3Event) {
  if (event.method === 'GET' || event.method === 'HEAD') return
  const fetchSite = getHeader(event, 'sec-fetch-site')
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw createError({ statusCode: 403, statusMessage: 'Pedido rechazado' })
  }
  const origin = getHeader(event, 'origin')
  if (origin) {
    const host = getRequestHost(event, { xForwardedHost: true })
    try {
      if (new URL(origin).host !== host) {
        throw createError({ statusCode: 403, statusMessage: 'Origen no permitido' })
      }
    } catch (e) {
      if ((e as { statusCode?: number }).statusCode === 403) throw e
      throw createError({ statusCode: 403, statusMessage: 'Origen inválido' })
    }
  }
  if (getHeader(event, 'x-requested-with') !== 'tape') {
    throw createError({ statusCode: 403, statusMessage: 'Falta cabecera de seguridad' })
  }
}

export function necesitaCambioClave(u: Pick<UsuarioAuthRemoto, 'app_metadata' | 'user_metadata'> | null | undefined): boolean {
  return Boolean(u?.app_metadata?.debe_cambiar_clave || u?.user_metadata?.debe_cambiar_clave)
}

export async function verificarUsuarioAuth(event: H3Event, token: string): Promise<EntradaCache | null> {
  const k = claveCache(token)
  const ahora = Date.now()
  const guardado = cacheUsuarios.get(k)
  if (guardado && guardado.hasta > ahora) return guardado
  if (guardado) cacheUsuarios.delete(k)

  const cfg = useRuntimeConfig(event)
  const usuario = await $fetch<UsuarioAuthRemoto>(
    `${cfg.public.supabaseUrl}/auth/v1/user`,
    {
      headers: { apikey: cfg.public.supabaseAnonKey, Authorization: `Bearer ${token}` },
      timeout: 5000,
    },
  ).catch(() => null)
  if (!usuario?.id) return null

  const entrada: EntradaCache = {
    id: usuario.id,
    email: usuario.email,
    debeCambiarClave: necesitaCambioClave(usuario),
    hasta: ahora + TTL_CACHE_MS,
  }
  if (cacheUsuarios.size >= MAX_CACHE) {
    const primera = cacheUsuarios.keys().next().value
    if (primera) cacheUsuarios.delete(primera)
  }
  cacheUsuarios.set(k, entrada)
  return entrada
}

export async function intercambiarRefreshToken(
  event: H3Event,
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string; expiresIn: number; usuario: EntradaCache } | null> {
  const cfg = useRuntimeConfig(event)
  const r = await $fetch<{ access_token: string; refresh_token: string; expires_in: number; user?: UsuarioAuthRemoto }>(
    `${cfg.public.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
    {
      method: 'POST',
      headers: { apikey: cfg.public.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: { refresh_token: refreshToken },
      timeout: 5000,
    },
  ).catch(() => null)
  if (!r?.access_token || !r.refresh_token) return null
  const usuario = r.user?.id
    ? { id: r.user.id, email: r.user.email, debeCambiarClave: necesitaCambioClave(r.user), hasta: Date.now() + TTL_CACHE_MS }
    : await verificarUsuarioAuth(event, r.access_token)
  if (!usuario) return null
  return { accessToken: r.access_token, refreshToken: r.refresh_token, expiresIn: r.expires_in, usuario }
}

async function refrescarSesion(event: H3Event, refreshToken: string): Promise<{ token: string; usuario: EntradaCache } | null> {
  const nueva = await intercambiarRefreshToken(event, refreshToken)
  if (!nueva) return null
  guardarCookiesSesion(event, nueva)
  cacheUsuarios.set(claveCache(nueva.accessToken), nueva.usuario)
  return { token: nueva.accessToken, usuario: nueva.usuario }
}

// Cada ruta de /api/mod/* llama a esto: valida CSRF, sesión (cookie HttpOnly o Bearer) y rol en `roles`.
export async function requerirModerador(event: H3Event, opciones: { permitirCambioClave?: boolean } = {}): Promise<Moderador> {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenMod(event)

  const headerToken = getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  const cookieToken = getCookie(event, COOKIE_AT)
  const refreshToken = getCookie(event, COOKIE_RT)
  let token = headerToken || cookieToken

  let usuario = token ? await verificarUsuarioAuth(event, token) : null
  if (!usuario && !headerToken && refreshToken) {
    const nueva = await refrescarSesion(event, refreshToken)
    if (nueva) {
      token = nueva.token
      usuario = nueva.usuario
    }
  }
  if (!usuario || !token) {
    if (!headerToken && (cookieToken || refreshToken)) limpiarCookiesSesion(event)
    throw createError({ statusCode: 401, statusMessage: 'La sesión venció. Volvé a entrar.' })
  }

  const { sql } = usarDb()
  const [fila] = await sql<{ rol: 'moderador' | 'admin' }[]>`select rol from roles where usuario_id = ${usuario.id}`
  if (!fila) {
    if (!headerToken) limpiarCookiesSesion(event)
    throw createError({ statusCode: 403, statusMessage: 'Tu usuario no tiene permiso de moderación.' })
  }
  if (usuario.debeCambiarClave && !opciones.permitirCambioClave) {
    throw createError({ statusCode: 403, statusMessage: 'Actualizá tu contraseña antes de usar el panel.' })
  }
  return { id: usuario.id, email: usuario.email, rol: fila.rol, debeCambiarClave: usuario.debeCambiarClave, token }
}

export async function registrar(m: Moderador, accion: string, objeto: string, objetoId: string | number, detalle?: string) {
  const { db } = usarDb()
  await db.insert(registroModeracion).values({ usuarioId: m.id, accion, objeto, objetoId: String(objetoId), detalle: detalle ?? null })
}
