export const LARGO_MINIMO_CLAVE = 10

export const MENSAJE_LIMITE_CORREO =
  'Ya salieron varios enlaces en la última hora y el correo está en pausa. Buscá el último que te llegó (mirá también en spam); si no hay ninguno, probá de nuevo en una hora.'

export function codigoErrorAuth(e: unknown): string | null {
  const datos = (e as { data?: { error_code?: unknown; error?: unknown } } | null)?.data
  if (typeof datos?.error_code === 'string' && datos.error_code) return datos.error_code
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
  if (codigo === 'otp_disabled') return 'Ese correo no tiene permiso de moderación.'
  return 'No se pudo mandar el enlace. Revisá el correo o probá en un rato.'
}

export function mensajeErrorClave(codigo: string | null): string {
  if (codigo === 'weak_password') {
    return 'Esa contraseña es muy fácil de adivinar. Probá con al menos 10 caracteres mezclando letras y números.'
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
  if (clave.length < LARGO_MINIMO_CLAVE) {
    return `Usá al menos ${LARGO_MINIMO_CLAVE} caracteres.`
  }
  if (clave !== repetir) {
    return 'Las contraseñas no coinciden.'
  }
  return null
}
