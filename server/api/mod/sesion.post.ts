import { z } from 'zod'

const esquema = z.object({
  accessToken: z.string().min(20).max(4096),
  refreshToken: z.string().min(6).max(1024),
  expiresIn: z.coerce.number().int().min(60).max(86_400).optional(),
})

// Canjea los tokens que deja el enlace de correo (#access_token=...) por cookies HttpOnly.
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenMod(event)

  if (!(await permitir(`mod-ses:${hashIp(event)}`, 600, 20))) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiados intentos' })
  }

  const parsed = esquema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Sesión inválida' })

  const usuario = await verificarUsuarioAuth(event, parsed.data.accessToken)
  if (!usuario) throw createError({ statusCode: 401, statusMessage: 'El enlace venció. Pedí uno nuevo.' })

  const { sql } = usarDb()
  const [rol] = await sql<{ rol: string }[]>`select rol from roles where usuario_id = ${usuario.id}`
  if (!rol) throw createError({ statusCode: 403, statusMessage: 'Tu usuario no tiene permiso de moderación.' })

  // Valida y rota el refresh token para invalidar el que viajó en el fragmento de la URL
  const rotada = await intercambiarRefreshToken(event, parsed.data.refreshToken)
  if (!rotada || rotada.usuario.id !== usuario.id) {
    throw createError({ statusCode: 401, statusMessage: 'El enlace venció. Pedí uno nuevo.' })
  }

  invalidarCacheToken(parsed.data.accessToken)
  guardarCookiesSesion(event, rotada)
  return { ok: true, debeCambiarClave: rotada.usuario.debeCambiarClave }
})
