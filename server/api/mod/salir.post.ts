export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenMod(event)

  const token = leerTokenCookie(event) ?? getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  invalidarCacheToken(token)
  limpiarCookiesSesion(event)

  if (token) {
    const cfg = useRuntimeConfig(event)
    enSegundoPlano(
      event,
      $fetch(`${cfg.public.supabaseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: { apikey: cfg.public.supabaseAnonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        timeout: 4000,
      }).catch(() => {}),
    )
  }

  return { ok: true }
})
