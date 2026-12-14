import type { H3Event } from 'h3'

export const CANAL = 'itapua'

// Avisa a los mapas abiertos por Supabase Realtime (Broadcast, canal privado). No escucha cambios de la base:
// un mensaje por envío, sin chequeos por cada persona conectada. Si falla, el polling cubre.
export async function avisar(event: H3Event, tipo: string, payload: unknown) {
  const cfg = useRuntimeConfig(event)
  const url = cfg.public.supabaseUrl
  const clave = cfg.supabaseServiceRoleKey
  if (!url || !clave) return
  try {
    await $fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { apikey: clave, Authorization: `Bearer ${clave}` },
      body: { messages: [{ topic: CANAL, event: tipo, payload, private: true }] },
      timeout: 3000,
    })
  } catch (e) {
    console.warn('No se pudo avisar por Realtime', (e as Error).message)
  }
}
