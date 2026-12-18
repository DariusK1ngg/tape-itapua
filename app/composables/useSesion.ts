import { codigoErrorAuth } from '~/utils/auth'

// Sesión de moderación en cookies HttpOnly gestionadas por el servidor (/api/mod/*).
// Ningún token queda en localStorage ni es accesible desde JavaScript.
export type ResultadoAuth = { ok: true } | { ok: false; error_code: string | null }

const CLAVE_VIEJA = 'tape:sesion'
const CON_CLAVE = 'tape:conClave'
const CABECERA_MOD = { 'X-Requested-With': 'tape' } as const

export function useSesion() {
  const sesion = useState<boolean>('sesion', () => false)
  const conClave = useState<boolean>('sesion-con-clave', () => false)
  const debeCambiarClave = useState<boolean>('sesion-debe-cambiar-clave', () => false)

  function marcarConClave(valor: boolean) {
    conClave.value = valor
    if (!import.meta.client) return
    if (valor) localStorage.setItem(CON_CLAVE, '1')
    else localStorage.removeItem(CON_CLAVE)
  }

  // Canjea los tokens que deja el enlace del correo (#access_token=...) o una sesión vieja en localStorage por cookies HttpOnly
  async function cargar() {
    if (!import.meta.client) return
    conClave.value = localStorage.getItem(CON_CLAVE) === '1'

    const hash = new URLSearchParams(location.hash.slice(1))
    const at = hash.get('access_token')
    const rt = hash.get('refresh_token')
    if (at && rt) {
      history.replaceState(null, '', location.pathname)
      try {
        const r = await $fetch<{ ok: true; debeCambiarClave: boolean }>('/api/mod/sesion', {
          method: 'POST',
          headers: CABECERA_MOD,
          body: { accessToken: at, refreshToken: rt, expiresIn: Number(hash.get('expires_in') ?? 3600) },
        })
        sesion.value = true
        debeCambiarClave.value = Boolean(r.debeCambiarClave)
        marcarConClave(false)
      } catch {
        sesion.value = false
      }
      return
    }

    // Migración transparente: si había tokens de la versión anterior en localStorage, los pasa a cookie HttpOnly y los borra
    const vieja = localStorage.getItem(CLAVE_VIEJA)
    if (vieja) {
      localStorage.removeItem(CLAVE_VIEJA)
      try {
        const s = JSON.parse(vieja) as { access_token?: string; refresh_token?: string }
        if (s.access_token && s.refresh_token) {
          const r = await $fetch<{ ok: true; debeCambiarClave: boolean }>('/api/mod/sesion', {
            method: 'POST',
            headers: CABECERA_MOD,
            body: { accessToken: s.access_token, refreshToken: s.refresh_token },
          })
          sesion.value = true
          debeCambiarClave.value = Boolean(r.debeCambiarClave)
        }
      } catch {}
    }
  }

  async function pedirEnlace(email: string): Promise<ResultadoAuth> {
    try {
      await $fetch('/api/mod/enlace', {
        method: 'POST',
        headers: CABECERA_MOD,
        body: { email },
      })
      return { ok: true }
    } catch (e) {
      return { ok: false, error_code: codigoErrorAuth(e) }
    }
  }

  async function entrarConClave(email: string, clave: string): Promise<ResultadoAuth> {
    try {
      const r = await $fetch<{ ok: true; debeCambiarClave: boolean }>('/api/mod/ingresar', {
        method: 'POST',
        headers: CABECERA_MOD,
        body: { email, clave },
      })
      sesion.value = true
      const obligatoria = Boolean(r.debeCambiarClave)
      debeCambiarClave.value = obligatoria
      marcarConClave(!obligatoria)
      return { ok: true }
    } catch (e) {
      return { ok: false, error_code: codigoErrorAuth(e) }
    }
  }

  async function ponerClave(clave: string, repetir = clave): Promise<ResultadoAuth> {
    try {
      await $fetch('/api/mod/clave', {
        method: 'POST',
        headers: CABECERA_MOD,
        body: { clave, repetir },
      })
      debeCambiarClave.value = false
      marcarConClave(true)
      return { ok: true }
    } catch (e) {
      return { ok: false, error_code: codigoErrorAuth(e) }
    }
  }

  async function api<T>(ruta: string, opciones: { method?: 'GET' | 'POST'; body?: Record<string, unknown> } = {}): Promise<T> {
    const headers = opciones.method && opciones.method !== 'GET' ? CABECERA_MOD : undefined
    return $fetch<T>(ruta, { ...opciones, headers })
  }

  async function salir() {
    sesion.value = false
    debeCambiarClave.value = false
    marcarConClave(false)
    if (import.meta.client) localStorage.removeItem(CLAVE_VIEJA)
    await $fetch('/api/mod/salir', { method: 'POST', headers: CABECERA_MOD }).catch(() => {})
  }

  return { sesion, conClave, debeCambiarClave, cargar, pedirEnlace, entrarConClave, ponerClave, api, salir }
}
