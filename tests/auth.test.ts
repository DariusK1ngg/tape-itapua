import { describe, expect, it } from 'vitest'
import {
  codigoErrorAuth,
  LARGO_MAXIMO_CLAVE,
  LARGO_MINIMO_CLAVE,
  MENSAJE_LIMITE_CORREO,
  mensajeErrorClave,
  mensajeErrorEnlace,
  mensajeErrorIngreso,
  reglasClave,
  validarClaveNueva,
} from '../app/utils/auth'

describe('autenticación del panel', () => {
  it('extrae error_code de GoTrue sin exponer texto crudo', () => {
    expect(codigoErrorAuth({ data: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } })).toBe('invalid_credentials')
    expect(codigoErrorAuth({ data: { error: 'invalid_grant' } })).toBe('invalid_grant')
    expect(codigoErrorAuth(new Error('network'))).toBeNull()
  })

  it('traduce los errores de ingreso con contraseña', () => {
    expect(mensajeErrorIngreso('invalid_credentials')).toBe('El correo o la contraseña no coinciden.')
    expect(mensajeErrorIngreso('invalid_grant')).toBe('El correo o la contraseña no coinciden.')
    expect(mensajeErrorIngreso('over_request_rate_limit')).toBe('Demasiados intentos. Esperá unos minutos.')
    expect(mensajeErrorIngreso('over_email_send_rate_limit')).toBe(MENSAJE_LIMITE_CORREO)
    expect(mensajeErrorIngreso('unexpected_failure')).not.toContain('unexpected_failure')
    expect(mensajeErrorIngreso(null)).toBe('No se pudo entrar. Revisá los datos o probá en un rato.')
  })

  it('traduce los errores del enlace al correo sin revelar si el correo existe', () => {
    expect(mensajeErrorEnlace('over_email_send_rate_limit')).toBe(MENSAJE_LIMITE_CORREO)
    expect(mensajeErrorEnlace('over_request_rate_limit')).toBe('Demasiados intentos. Esperá unos minutos.')
    expect(mensajeErrorEnlace('otp_disabled')).toBe('No se pudo mandar el enlace. Revisá el correo o probá en un rato.')
    expect(mensajeErrorEnlace('otra_cosa')).not.toContain('otra_cosa')
  })

  it('valida todas las reglas de la contraseña nueva', () => {
    // Válidas con todos los símbolos permitidos
    expect(validarClaveNueva('Abcdef1.', 'Abcdef1.')).toBeNull()
    expect(validarClaveNueva('Tape2026-itapua_#$%+!*?=', 'Tape2026-itapua_#$%+!*?=')).toBeNull()
    expect(reglasClave('Abcdef1.').every((r) => r.cumple)).toBe(true)

    // Largo < 8 o > 30
    expect(validarClaveNueva('Abc123.', 'Abc123.')).toContain(`${LARGO_MINIMO_CLAVE} y ${LARGO_MAXIMO_CLAVE}`)
    const muyLarga = `Aa1.${'b'.repeat(27)}`
    expect(muyLarga.length).toBe(31)
    expect(validarClaveNueva(muyLarga, muyLarga)).toContain(`${LARGO_MINIMO_CLAVE} y ${LARGO_MAXIMO_CLAVE}`)

    // Sin mayúscula
    expect(validarClaveNueva('abcdef1.', 'abcdef1.')).toContain('mayúscula')

    // Menos de 2 minúsculas
    expect(validarClaveNueva('ABCDEa1.', 'ABCDEa1.')).toContain('2 minúsculas')

    // Sin número
    expect(validarClaveNueva('Abcdefg.', 'Abcdefg.')).toContain('número')

    // Sin carácter especial
    expect(validarClaveNueva('Abcdef12', 'Abcdef12')).toContain('especial')

    // Caracteres prohibidos: espacio, Ñ, acento, otros símbolos (@)
    expect(validarClaveNueva('Abcdef 1.', 'Abcdef 1.')).toContain('sin acentos ni Ñ')
    expect(validarClaveNueva('AbcdefÑ1.', 'AbcdefÑ1.')).toContain('sin acentos ni Ñ')
    expect(validarClaveNueva('Abcdéf1.', 'Abcdéf1.')).toContain('sin acentos ni Ñ')
    expect(validarClaveNueva('Abcdef1@', 'Abcdef1@')).toContain('sin acentos ni Ñ')

    // No coinciden
    expect(validarClaveNueva('Abcdef1.', 'Abcdef1-')).toBe('Las contraseñas no coinciden.')
  })

  it('traduce los errores al guardar contraseña', () => {
    expect(mensajeErrorClave('reauthentication_needed')).toBe('Volvé a entrar con el enlace y probá de nuevo.')
    expect(mensajeErrorClave('weak_password')).toContain('reglas')
    expect(mensajeErrorClave('same_password')).toContain('distinta')
    expect(mensajeErrorClave('internal_error')).not.toContain('internal_error')
  })
})
