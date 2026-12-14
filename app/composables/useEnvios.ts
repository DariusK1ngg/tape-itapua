import { createStore, del, entries, set } from 'idb-keyval'
import type { AyudaPublica, HogarPublico, RutaPublica, VehiculoPublico } from '#shared/tipos'

export interface Pendiente {
  id: string
  url: string
  cuerpo: Record<string, unknown>
  creado: number
  intentos: number
}

export type Resultado =
  | { tipo: 'enviado'; datos: { hogar?: HogarPublico; ruta?: RutaPublica; ayuda?: AyudaPublica; vehiculo?: VehiculoPublico; unido?: boolean; cerrado?: boolean } }
  | { tipo: 'pendiente' }
  | { tipo: 'error'; mensaje: string }

let store: ReturnType<typeof createStore> | undefined
const tienda = () => (store ??= createStore('tape-itapua', 'pendientes'))
let enviando = false

function esErrorDeRed(e: unknown): boolean {
  const s = (e as { statusCode?: number; status?: number })?.statusCode ?? (e as { status?: number })?.status
  return !s
}

export function useEnvios() {
  const pendientes = useState<Pendiente[]>('pendientes', () => [])
  const { sumarHogar, sumarRuta, quitarRuta, poner, quitar } = useEstado()

  async function refrescar() {
    const lista = await entries<string, Pendiente>(tienda())
    pendientes.value = lista.map(([, v]) => v).sort((a, b) => a.creado - b.creado)
  }

  function aplicar(datos: Record<string, unknown>) {
    if (datos.hogar) sumarHogar(datos.hogar as HogarPublico)
    if (datos.ruta) {
      if (datos.cerrado) quitarRuta((datos.ruta as RutaPublica).id)
      else sumarRuta(datos.ruta as RutaPublica)
    }
    if (datos.ayuda) {
      if (datos.cerrado) quitar('ayuda', (datos.ayuda as AyudaPublica).id)
      else poner('ayuda', datos.ayuda as AyudaPublica)
    }
    if (datos.vehiculo) poner('vehiculos', datos.vehiculo as VehiculoPublico)
  }

  async function enviar(url: string, cuerpo: Record<string, unknown>): Promise<Resultado> {
    const guardar = async () => {
      const p: Pendiente = { id: crypto.randomUUID?.() ?? String(Date.now()), url, cuerpo, creado: Date.now(), intentos: 0 }
      await set(p.id, p, tienda())
      await refrescar()
      return { tipo: 'pendiente' } as const
    }
    if (!navigator.onLine) return guardar()
    try {
      const datos = await $fetch<Record<string, unknown>>(url, { method: 'POST', body: cuerpo, timeout: 15_000 })
      aplicar(datos)
      return { tipo: 'enviado', datos }
    } catch (e) {
      if (esErrorDeRed(e)) return guardar()
      const msg = (e as { statusMessage?: string; data?: { statusMessage?: string } }).data?.statusMessage
        ?? (e as { statusMessage?: string }).statusMessage
      return { tipo: 'error', mensaje: msg || 'No se pudo enviar. Probá de nuevo.' }
    }
  }

  // Manda lo que quedó guardado sin señal, de a uno y en orden.
  async function vaciar() {
    if (enviando || !navigator.onLine) return
    enviando = true
    try {
      await refrescar()
      for (const p of pendientes.value) {
        try {
          const datos = await $fetch<Record<string, unknown>>(p.url, { method: 'POST', body: p.cuerpo, timeout: 15_000 })
          aplicar(datos)
          await del(p.id, tienda())
        } catch (e) {
          if (esErrorDeRed(e)) break
          const s = (e as { statusCode?: number }).statusCode
          if (s === 429) break
          // Rechazado por el servidor (vencido, inválido): se descarta para no trabar la cola
          await del(p.id, tienda())
        }
      }
    } finally {
      enviando = false
      await refrescar()
    }
  }

  function iniciar() {
    if (import.meta.server) return
    refrescar().then(vaciar)
    window.addEventListener('online', () => setTimeout(vaciar, 1500))
    setInterval(vaciar, 60_000)
  }

  return { pendientes, enviar, vaciar, iniciar }
}
