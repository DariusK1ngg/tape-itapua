export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  verificarOrigenMod(event)

  const token = leerTokenCookie(event) ?? getHeader(event, 'authorization')?.replace(/^Bearer\s+/i, '')
  const refresh = leerRefreshCookie(event)
  invalidarCacheToken(token)
  limpiarCookiesSesion(event)

  const cfg = useRuntimeConfig(event)
  const revocar = async () => {
    let at = token
    if (!at && refresh) {
      const nueva = await intercambiarRefreshToken(event, refresh)
      at = nueva?.accessToken
    }
    if (!at) return
    await $fetch(`${cfg.public.supabaseUrl}/auth/v1/logout`, {
      method: 'POST',
      headers: { apikey: cfg.public.supabaseAnonKey, Authorization: `Bearer ${at}`, 'Content-Type': 'application/json' },
      timeout: 4000,
    }).catch(() => {})
  }
  if (token || refresh) enSegundoPlano(event, revocar())

  return { ok: true }
})
