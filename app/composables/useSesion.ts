// Sesión de moderación con Supabase Auth por REST (sin supabase-js: el panel queda liviano).
// Se entra con un enlace al correo; el registro público está apagado, así que solo entran usuarios creados a mano.
interface Sesion {
  access_token: string
  refresh_token: string
  expires_at: number
}

const CLAVE = 'tape:sesion'

export function useSesion() {
  const cfg = useRuntimeConfig().public
  const sesion = useState<Sesion | null>('sesion', () => null)
  const cabeceras = { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' }

  function guardar(s: Sesion | null) {
    sesion.value = s
    if (s) localStorage.setItem(CLAVE, JSON.stringify(s))
    else localStorage.removeItem(CLAVE)
  }

  // Lee el token que deja el enlace del correo en la URL (#access_token=...) o el guardado
  function cargar() {
    const hash = new URLSearchParams(location.hash.slice(1))
    const at = hash.get('access_token')
    const rt = hash.get('refresh_token')
    if (at && rt) {
      guardar({ access_token: at, refresh_token: rt, expires_at: Date.now() / 1000 + Number(hash.get('expires_in') ?? 3600) })
      history.replaceState(null, '', location.pathname)
      return
    }
    try {
      const g = localStorage.getItem(CLAVE)
      if (g) sesion.value = JSON.parse(g)
    } catch {}
  }

  async function pedirEnlace(email: string) {
    const redirect = `${location.origin}/panel`
    await $fetch(`${cfg.supabaseUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(redirect)}`, {
      method: 'POST',
      headers: cabeceras,
      body: { email, create_user: false },
    })
  }

  async function token(): Promise<string | null> {
    const s = sesion.value
    if (!s) return null
    if (s.expires_at - Date.now() / 1000 > 60) return s.access_token
    try {
      const r = await $fetch<{ access_token: string; refresh_token: string; expires_in: number }>(
        `${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
        { method: 'POST', headers: cabeceras, body: { refresh_token: s.refresh_token } },
      )
      guardar({ access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Date.now() / 1000 + r.expires_in })
      return r.access_token
    } catch {
      guardar(null)
      return null
    }
  }

  async function api<T>(ruta: string, opciones: { method?: 'GET' | 'POST'; body?: Record<string, unknown> } = {}): Promise<T> {
    const t = await token()
    if (!t) throw createError({ statusCode: 401, statusMessage: 'Iniciá sesión' })
    return $fetch<T>(ruta, { ...opciones, headers: { Authorization: `Bearer ${t}` } })
  }

  async function salir() {
    const t = sesion.value?.access_token
    guardar(null)
    if (t) await $fetch(`${cfg.supabaseUrl}/auth/v1/logout`, { method: 'POST', headers: { ...cabeceras, Authorization: `Bearer ${t}` } }).catch(() => {})
  }

  return { sesion, cargar, pedirEnlace, api, salir }
}
