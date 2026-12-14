import { codigoErrorAuth } from '~/utils/auth'

// Sesión de moderación con Supabase Auth por REST (sin supabase-js: el panel queda liviano).
// El registro público está apagado; se entra con correo y contraseña, o con enlace la primera vez y para recuperar acceso.
interface Sesion {
  access_token: string
  refresh_token: string
  expires_at: number
}

export type ResultadoAuth = { ok: true } | { ok: false; error_code: string | null }

const CLAVE = 'tape:sesion'
const CON_CLAVE = 'tape:conClave'

interface UsuarioAuth {
  user_metadata?: { debe_cambiar_clave?: boolean }
}

export function useSesion() {
  const cfg = useRuntimeConfig().public
  const sesion = useState<Sesion | null>('sesion', () => null)
  const conClave = useState<boolean>('sesion-con-clave', () => false)
  const debeCambiarClave = useState<boolean>('sesion-debe-cambiar-clave', () => false)
  const cabeceras = { apikey: cfg.supabaseAnonKey, 'Content-Type': 'application/json' }

  function guardar(s: Sesion | null) {
    sesion.value = s
    if (s) localStorage.setItem(CLAVE, JSON.stringify(s))
    else localStorage.removeItem(CLAVE)
  }

  function marcarConClave(valor: boolean) {
    conClave.value = valor
    if (valor) localStorage.setItem(CON_CLAVE, '1')
    else localStorage.removeItem(CON_CLAVE)
  }

  // Lee el token que deja el enlace del correo en la URL (#access_token=...) o el guardado
  function cargar() {
    const hash = new URLSearchParams(location.hash.slice(1))
    const at = hash.get('access_token')
    const rt = hash.get('refresh_token')
    if (at && rt) {
      guardar({ access_token: at, refresh_token: rt, expires_at: Date.now() / 1000 + Number(hash.get('expires_in') ?? 3600) })
      marcarConClave(false)
      history.replaceState(null, '', location.pathname)
      return
    }
    try {
      const g = localStorage.getItem(CLAVE)
      if (g) sesion.value = JSON.parse(g)
      conClave.value = localStorage.getItem(CON_CLAVE) === '1'
    } catch {}
  }

  async function pedirEnlace(email: string): Promise<ResultadoAuth> {
    const redirect = `${location.origin}/panel`
    try {
      await $fetch(`${cfg.supabaseUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(redirect)}`, {
        method: 'POST',
        headers: cabeceras,
        body: { email, create_user: false },
      })
      return { ok: true }
    } catch (e) {
      return { ok: false, error_code: codigoErrorAuth(e) }
    }
  }

  async function entrarConClave(email: string, clave: string): Promise<ResultadoAuth> {
    try {
      const r = await $fetch<{ access_token: string; refresh_token: string; expires_in: number; user?: UsuarioAuth }>(
        `${cfg.supabaseUrl}/auth/v1/token?grant_type=password`,
        {
          method: 'POST',
          headers: cabeceras,
          body: { email, password: clave },
        },
      )
      guardar({ access_token: r.access_token, refresh_token: r.refresh_token, expires_at: Date.now() / 1000 + r.expires_in })
      const obligatoria = Boolean(r.user?.user_metadata?.debe_cambiar_clave)
      debeCambiarClave.value = obligatoria
      marcarConClave(!obligatoria)
      return { ok: true }
    } catch (e) {
      return { ok: false, error_code: codigoErrorAuth(e) }
    }
  }

  async function revisarClaveObligatoria(): Promise<boolean> {
    const t = await token()
    if (!t) return false
    try {
      const u = await $fetch<UsuarioAuth>(`${cfg.supabaseUrl}/auth/v1/user`, {
        headers: { apikey: cfg.supabaseAnonKey, Authorization: `Bearer ${t}` },
      })
      const obligatoria = Boolean(u?.user_metadata?.debe_cambiar_clave)
      debeCambiarClave.value = obligatoria
      if (obligatoria) marcarConClave(false)
      return obligatoria
    } catch {
      return debeCambiarClave.value
    }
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

  async function ponerClave(clave: string): Promise<ResultadoAuth> {
    const t = await token()
    if (!t) return { ok: false, error_code: 'reauthentication_needed' }
    try {
      await $fetch(`${cfg.supabaseUrl}/auth/v1/user`, {
        method: 'PUT',
        headers: { ...cabeceras, Authorization: `Bearer ${t}` },
        body: { password: clave, data: { debe_cambiar_clave: false } },
      })
      debeCambiarClave.value = false
      marcarConClave(true)
      return { ok: true }
    } catch (e) {
      return { ok: false, error_code: codigoErrorAuth(e) }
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
    debeCambiarClave.value = false
    marcarConClave(false)
    if (t) await $fetch(`${cfg.supabaseUrl}/auth/v1/logout`, { method: 'POST', headers: { ...cabeceras, Authorization: `Bearer ${t}` } }).catch(() => {})
  }

  return { sesion, conClave, debeCambiarClave, cargar, revisarClaveObligatoria, pedirEnlace, entrarConClave, ponerClave, api, salir }
}
