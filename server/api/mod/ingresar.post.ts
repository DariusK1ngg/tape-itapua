import { createHmac } from 'node:crypto'
import { z } from 'zod'
import { codigoErrorAuth } from '#shared/auth'
import type { UsuarioAuthRemoto } from '../../utils/moderacion'

const esquema = z.object({
  email: z.email('Correo inválido').max(120),
  clave: z.string().min(1).max(120),
})

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenMod(event)

  const ip = hashIp(event)
  if (!(await permitir(`mod-in:${ip}`, 600, 15))) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiados intentos', data: { error_code: 'over_request_rate_limit' } })
  }

  const parsed = esquema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Datos inválidos', data: { error_code: 'invalid_credentials' } })
  }

  const emailNormal = parsed.data.email.trim().toLowerCase()
  const emailHash = createHmac('sha256', salIp(event)).update(emailNormal).digest('hex').slice(0, 32)
  if (!(await permitir(`mod-in-e:${emailHash}`, 900, 10))) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiados intentos', data: { error_code: 'over_request_rate_limit' } })
  }

  const cfg = useRuntimeConfig(event)
  let r: { access_token: string; refresh_token: string; expires_in: number; user?: UsuarioAuthRemoto }
  try {
    r = await $fetch(`${cfg.public.supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: cfg.public.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: { email: emailNormal, password: parsed.data.clave },
      timeout: 5000,
    })
  } catch (e) {
    const code = codigoErrorAuth(e) ?? 'invalid_credentials'
    throw createError({ statusCode: code === 'over_request_rate_limit' ? 429 : 401, statusMessage: 'No se pudo entrar', data: { error_code: code } })
  }

  const uid = r.user?.id
  if (!uid || !r.access_token || !r.refresh_token) {
    throw createError({ statusCode: 401, statusMessage: 'No se pudo entrar', data: { error_code: 'invalid_credentials' } })
  }
  const { sql } = usarDb()
  const [rol] = await sql<{ rol: string }[]>`select rol from roles where usuario_id = ${uid}`
  if (!rol) {
    throw createError({ statusCode: 403, statusMessage: 'Tu usuario no tiene permiso de moderación.' })
  }

  guardarCookiesSesion(event, { accessToken: r.access_token, refreshToken: r.refresh_token, expiresIn: r.expires_in })
  return { ok: true, debeCambiarClave: necesitaCambioClave(r.user) }
})
