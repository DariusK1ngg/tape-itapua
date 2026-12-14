const CLAVE = 'tape:dispositivo'

// Identificador anónimo del celular. No se relaciona con ninguna persona.
export function useDispositivo(): string {
  if (import.meta.server) return ''
  let id = localStorage.getItem(CLAVE)
  if (!id || !/^[a-zA-Z0-9-]{16,64}$/.test(id)) {
    id = crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(CLAVE, id)
  }
  return id
}
