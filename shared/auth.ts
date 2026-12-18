export const LARGO_MINIMO_CLAVE = 8
export const LARGO_MAXIMO_CLAVE = 30
export const ESPECIALES_CLAVE = '.-_$%#+!*?='

const SOLO_PERMITIDOS = /^[A-Za-z0-9._$%#+!*?=-]+$/
const TIENE_ESPECIAL = /[._$%#+!*?=-]/

export const MENSAJE_LIMITE_CORREO =
  'Ya salieron varios enlaces en la última hora y el correo está en pausa. Buscá el último que te llegó (mirá también en spam); si no hay ninguno, probá de nuevo en una hora.'

export interface ReglaClave {
  id: string
  texto: string
  cumple: boolean
}

export function reglasClave(clave: string): ReglaClave[] {
  return [
    { id: 'largo', texto: 'Entre 8 y 30 caracteres', cumple: clave.length >= LARGO_MINIMO_CLAVE && clave.length <= LARGO_MAXIMO_CLAVE },
    { id: 'mayus', texto: 'Al menos 1 mayúscula (A–Z)', cumple: /[A-Z]/.test(clave) },
    { id: 'minus', texto: 'Al menos 2 minúsculas (a–z)', cumple: (clave.match(/[a-z]/g)?.length ?? 0) >= 2 },
    { id: 'num', texto: 'Al menos 1 número', cumple: /[0-9]/.test(clave) },
    { id: 'esp', texto: 'Al menos 1 especial: .\u00A0-\u00A0_\u00A0$\u00A0%\u00A0#\u00A0+\u00A0!\u00A0*\u00A0?\u00A0=', cumple: TIENE_ESPECIAL.test(clave) },
    { id: 'solo', texto: 'Solo esos caracteres (sin espacios, sin Ñ ni acentos)', cumple: clave.length > 0 && SOLO_PERMITIDOS.test(clave) },
  ]
}

export function codigoErrorAuth(e: unknown): string | null {
  const datos = (e as { data?: { error_code?: unknown; error?: unknown; data?: { error_code?: unknown } } } | null)?.data
  if (typeof datos?.error_code === 'string' && datos.error_code) return datos.error_code
  if (typeof datos?.data?.error_code === 'string' && datos.data.error_code) return datos.data.error_code
  if (typeof datos?.error === 'string' && datos.error) return datos.error
  return null
}

export function mensajeErrorIngreso(codigo: string | null): string {
  if (codigo === 'invalid_credentials' || codigo === 'invalid_grant') {
    return 'El correo o la contraseña no coinciden.'
  }
  if (codigo === 'over_request_rate_limit') {
    return 'Demasiados intentos. Esperá unos minutos.'
  }
  if (codigo === 'over_email_send_rate_limit') {
    return MENSAJE_LIMITE_CORREO
  }
  return 'No se pudo entrar. Revisá los datos o probá en un rato.'
}

export function mensajeErrorEnlace(codigo: string | null): string {
  if (codigo === 'over_email_send_rate_limit') return MENSAJE_LIMITE_CORREO
  if (codigo === 'over_request_rate_limit') return 'Demasiados intentos. Esperá unos minutos.'
  return 'No se pudo mandar el enlace. Revisá el correo o probá en un rato.'
}

export function mensajeErrorClave(codigo: string | null): string {
  if (codigo === 'weak_password') {
    return 'Esa contraseña es muy fácil de adivinar. Probá con otra combinación que cumpla las reglas.'
  }
  if (codigo === 'reauthentication_needed') {
    return 'Volvé a entrar con el enlace y probá de nuevo.'
  }
  if (codigo === 'same_password') {
    return 'Elegí una contraseña distinta a la que ya usabas.'
  }
  if (codigo === 'over_request_rate_limit') {
    return 'Demasiados intentos. Esperá unos minutos.'
  }
  return 'No se pudo guardar la contraseña. Probá de nuevo en un rato.'
}

export function validarClaveNueva(clave: string, repetir: string): string | null {
  if (clave.length < LARGO_MINIMO_CLAVE || clave.length > LARGO_MAXIMO_CLAVE) {
    return `Usá entre ${LARGO_MINIMO_CLAVE} y ${LARGO_MAXIMO_CLAVE} caracteres.`
  }
  if (!SOLO_PERMITIDOS.test(clave)) {
    return 'Usá solo letras sin acentos ni Ñ, números y estos símbolos: . - _ $ % # + ! * ? ='
  }
  if (!/[A-Z]/.test(clave)) {
    return 'Sumá al menos 1 mayúscula (A–Z).'
  }
  if ((clave.match(/[a-z]/g)?.length ?? 0) < 2) {
    return 'Sumá al menos 2 minúsculas (a–z).'
  }
  if (!/[0-9]/.test(clave)) {
    return 'Sumá al menos 1 número.'
  }
  if (!TIENE_ESPECIAL.test(clave)) {
    return 'Sumá al menos 1 carácter especial: . - _ $ % # + ! * ? ='
  }
  if (clave !== repetir) {
    return 'Las contraseñas no coinciden.'
  }
  return null
}
