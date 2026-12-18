import { z } from 'zod'
import { codigoErrorAuth, validarClaveNueva } from '#shared/auth'

const esquema = z.object({
  clave: z.string().min(1).max(60),
  repetir: z.string().min(1).max(60),
})

export default defineEventHandler(async (event) => {
  const m = await requerirModerador(event, { permitirCambioClave: true })

  const parsed = esquema.safeParse(await readBody(event).catch(() => null))
  if (!parsed.success) throw createError({ statusCode: 400, statusMessage: 'Datos inválidos' })

  const fallo = validarClaveNueva(parsed.data.clave, parsed.data.repetir)
  if (fallo) throw createError({ statusCode: 400, statusMessage: fallo })

  const cfg = useRuntimeConfig(event)
  try {
    await $fetch(`${cfg.public.supabaseUrl}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        apikey: cfg.public.supabaseAnonKey,
        Authorization: `Bearer ${m.token}`,
        'Content-Type': 'application/json',
      },
      body: { password: parsed.data.clave, data: { debe_cambiar_clave: false } },
      timeout: 5000,
    })
  } catch (e) {
    const code = codigoErrorAuth(e)
    throw createError({
      statusCode: code === 'over_request_rate_limit' ? 429 : 400,
      statusMessage: 'No se pudo guardar la contraseña',
      data: { error_code: code },
    })
  }

  // Si la marca de clave temporal estaba en app_metadata, también se limpia con la service role
  if (cfg.supabaseServiceRoleKey) {
    await $fetch(`${cfg.public.supabaseUrl}/auth/v1/admin/users/${m.id}`, {
      method: 'PUT',
      headers: {
        apikey: cfg.supabaseServiceRoleKey,
        Authorization: `Bearer ${cfg.supabaseServiceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: { app_metadata: { debe_cambiar_clave: false } },
      timeout: 5000,
    }).catch(() => {})
  }

  invalidarCacheToken(m.token)
  return { ok: true }
})
