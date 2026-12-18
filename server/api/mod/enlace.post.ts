import { z } from 'zod'
import { codigoErrorAuth } from '#shared/auth'

const esquema = z.object({ email: z.email('Correo inválido').max(120) })

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenMod(event)

  if (!(await permitir(`mod-otp:${hashIp(event)}`, 3600, 10))) {
    throw createError({ statusCode: 429, statusMessage: 'Demasiados intentos', data: { error_code: 'over_request_rate_limit' } })
  }

  const parsed = esquema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: 'Correo inválido' })
  }

  const cfg = useRuntimeConfig(event)
  const origin = getHeader(event, 'origin')
  const base = import.meta.dev && origin ? origin : cfg.public.siteUrl.replace(/\/$/, '')
  const redirect = `${base}/panel`

  try {
    await $fetch(`${cfg.public.supabaseUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(redirect)}`, {
      method: 'POST',
      headers: { apikey: cfg.public.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: { email: parsed.data.email.trim(), create_user: false },
      timeout: 5000,
    })
  } catch (e) {
    const code = codigoErrorAuth(e)
    // No revelar si un correo existe o no en moderación (otp_disabled)
    if (code === 'otp_disabled') return { ok: true }
    if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') {
      throw createError({ statusCode: 429, statusMessage: 'Límite alcanzado', data: { error_code: code } })
    }
    throw createError({ statusCode: 400, statusMessage: 'No se pudo mandar el enlace', data: { error_code: code } })
  }

  return { ok: true }
})
