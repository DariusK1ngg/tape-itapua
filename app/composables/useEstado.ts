import type { Estado, HogarPublico, RutaPublica } from '#shared/tipos'

const CLAVE_GUARDADO = 'tape:estado'
const POLL_MS = 30_000
const REFRESCO_COMPLETO_MS = 180_000

type Conexion = 'cargando' | 'en-vivo' | 'consultando' | 'sin-conexion' | 'error'

// La respuesta de /api/estado puede salir de una caché (CDN o celular) y ser anterior a un cambio que ya llegó en vivo
const RETENER_MS = 45_000
const recientes: { en: number; aplicar: () => void }[] = []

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
      // Una copia más vieja que la que ya se ve no la reemplaza
      if (!descargado.value || e.generado >= descargado.value) {
        estado.value = e
        descargado.value = e.generado
        while (recientes.length && Date.now() - recientes[0]!.en > RETENER_MS) recientes.shift()
        for (const r of recientes) r.aplicar()
        try {
          localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(estado.value))
        } catch {}
      }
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

  type Lista = 'hogares' | 'rutas' | 'ayuda' | 'vehiculos' | 'oficiales' | 'riesgo' | 'fotos'

  function poner<K extends Lista>(lista: K, item: NonNullable<Estado[K]>[number]) {
    if (!estado.value) return
    const actual = (estado.value[lista] ?? []) as { id: number }[]
    estado.value = { ...estado.value, [lista]: [item, ...actual.filter((x) => x.id !== (item as { id: number }).id)] }
  }

  function quitar(lista: Lista, id: number) {
    if (!estado.value) return
    const actual = (estado.value[lista] ?? []) as { id: number }[]
    estado.value = { ...estado.value, [lista]: actual.filter((x) => x.id !== id) }
  }

  const sumarHogar = (h: HogarPublico) => poner('hogares', h)
  const sumarRuta = (r: RutaPublica) => poner('rutas', r)
  const quitarRuta = (id: number) => quitar('rutas', id)

  function enVivo(aplicar: () => void) {
    aplicar()
    recientes.push({ en: Date.now(), aplicar })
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
    const eventos: [string, Lista][] = [
      ['hogar', 'hogares'], ['ruta', 'rutas'], ['ayuda', 'ayuda'], ['vehiculo', 'vehiculos'], ['oficial', 'oficiales'], ['riesgo', 'riesgo'], ['foto', 'fotos'],
    ]
    // Con la pantalla apagada más de un minuto se corta el canal para ahorrar batería; al volver se reconecta y se trae todo
    let apagado: ReturnType<typeof setTimeout> | undefined
    document.addEventListener('visibilitychange', () => {
      clearTimeout(apagado)
      if (document.hidden) apagado = setTimeout(() => cliente.disconnect(), 60_000)
      else if (!cliente.isConnected()) {
        cliente.connect()
        traer()
      }
    })
    for (const [ev, lista] of eventos) {
      canal.on('broadcast', { event: ev }, ({ payload }) => enVivo(() => poner(lista, payload as never)))
      canal.on('broadcast', { event: `${ev}_fin` }, ({ payload }) => enVivo(() => quitar(lista, (payload as { id: number }).id)))
    }
    canal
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

  return { estado, descargado, conexion, iniciar, traer, sumarHogar, sumarRuta, quitarRuta, poner, quitar }
}
