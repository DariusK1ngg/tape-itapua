import type { Estado, HogarPublico, RutaPublica } from '#shared/tipos'

const CLAVE_GUARDADO = 'tape:estado'
const POLL_MS = 30_000
const REFRESCO_COMPLETO_MS = 180_000

type Conexion = 'cargando' | 'en-vivo' | 'consultando' | 'sin-conexion' | 'error'

let iniciado = false
let temporizador: ReturnType<typeof setTimeout> | undefined
let canalVivo = false

export function useEstado() {
  const estado = useState<Estado | null>('estado', () => null)
  const descargado = useState<string | null>('estado:descargado', () => null)
  const conexion = useState<Conexion>('estado:conexion', () => 'cargando')

  async function traer() {
    try {
      const e = await $fetch<Estado>('/api/estado', { timeout: 12_000 })
      estado.value = e
      descargado.value = e.generado
      try {
        localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(e))
      } catch {}
      if (conexion.value !== 'en-vivo') conexion.value = canalVivo ? 'en-vivo' : 'consultando'
    } catch {
      conexion.value = navigator.onLine ? 'error' : 'sin-conexion'
    }
  }

  function programar() {
    clearTimeout(temporizador)
    // Con el canal en vivo igual se refresca cada 3 min, para que los vencimientos se apliquen.
    const espera = canalVivo ? REFRESCO_COMPLETO_MS : POLL_MS + Math.random() * 5000
    temporizador = setTimeout(async () => {
      if (!document.hidden) await traer()
      programar()
    }, espera)
  }

  function sumarHogar(h: HogarPublico) {
    if (!estado.value) return
    estado.value = { ...estado.value, hogares: [h, ...estado.value.hogares.filter((x) => x.id !== h.id)] }
  }

  function sumarRuta(r: RutaPublica) {
    if (!estado.value) return
    const resto = estado.value.rutas.filter((x) => x.id !== r.id)
    estado.value = { ...estado.value, rutas: [r, ...resto] }
  }

  function quitarRuta(id: number) {
    if (!estado.value) return
    estado.value = { ...estado.value, rutas: estado.value.rutas.filter((x) => x.id !== id) }
  }

  async function conectarVivo() {
    const cfg = useRuntimeConfig().public
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return
    const { RealtimeClient } = await import('@supabase/realtime-js')
    const cliente = new RealtimeClient(`${cfg.supabaseUrl.replace(/^http/, 'ws')}/realtime/v1`, {
      params: { apikey: cfg.supabaseAnonKey, eventsPerSecond: 5 },
    })
    // Canal privado: la clave pública solo permite escuchar (política en realtime.messages)
    const canal = cliente.channel('itapua', { config: { private: true } })
    canal
      .on('broadcast', { event: 'hogar' }, ({ payload }) => sumarHogar(payload as HogarPublico))
      .on('broadcast', { event: 'ruta' }, ({ payload }) => sumarRuta(payload as RutaPublica))
      .on('broadcast', { event: 'ruta_fin' }, ({ payload }) => quitarRuta((payload as { id: number }).id))
      .subscribe((s) => {
        const antes = canalVivo
        canalVivo = s === 'SUBSCRIBED'
        if (navigator.onLine) conexion.value = canalVivo ? 'en-vivo' : 'consultando'
        if (antes !== canalVivo) {
          if (canalVivo) traer()
          programar()
        }
      })
  }

  function iniciar() {
    if (iniciado || import.meta.server) return
    iniciado = true
    try {
      const guardado = localStorage.getItem(CLAVE_GUARDADO)
      if (guardado) {
        const e = JSON.parse(guardado) as Estado
        estado.value = e
        descargado.value = e.generado
      }
    } catch {}
    traer().then(programar)
    window.addEventListener('online', () => {
      conexion.value = canalVivo ? 'en-vivo' : 'consultando'
      traer()
    })
    window.addEventListener('offline', () => (conexion.value = 'sin-conexion'))
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && descargado.value && Date.now() - new Date(descargado.value).getTime() > POLL_MS) traer()
    })
    // El canal en vivo se conecta después de pintar el mapa
    setTimeout(() => conectarVivo().catch(() => {}), 1500)
  }

  return { estado, descargado, conexion, iniciar, traer, sumarHogar, sumarRuta, quitarRuta }
}
