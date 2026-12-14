export interface Lugar {
  lat: number
  lng: number
  fuente: 'gps' | 'mapa'
  precision?: number
}

export function useReporte() {
  const lugar = useState<Lugar | null>('reporte:lugar', () => null)
  const eligiendoEnMapa = useState('reporte:eligiendo', () => false)
  const abierto = useState('reporte:abierto', () => false)
  const tipo = useState<'hogar' | 'ruta' | 'ayuda'>('reporte:tipo', () => 'ruta')
  const errorGps = useState<string | null>('reporte:errorGps', () => null)
  const buscandoGps = useState('reporte:buscandoGps', () => false)

  function leer(alta: boolean): Promise<GeolocationPosition> {
    return new Promise((ok, mal) =>
      navigator.geolocation.getCurrentPosition(ok, mal, {
        enableHighAccuracy: alta,
        timeout: alta ? 12_000 : 20_000,
        maximumAge: alta ? 60_000 : 300_000,
      }),
    )
  }

  async function pedirGps(): Promise<Lugar | null> {
    errorGps.value = null
    if (!('geolocation' in navigator) || !isSecureContext) {
      errorGps.value = 'Este navegador no deja leer la ubicación. Marcá el lugar en el mapa.'
      return null
    }
    buscandoGps.value = true
    try {
      // Muchos celulares fallan con el GPS fino adentro de una casa: se reintenta con la ubicación por antena o wifi
      const p = await leer(true).catch((e: GeolocationPositionError) => {
        if (e.code === e.PERMISSION_DENIED) throw e
        return leer(false)
      })
      const l: Lugar = { lat: p.coords.latitude, lng: p.coords.longitude, fuente: 'gps', precision: p.coords.accuracy }
      lugar.value = l
      return l
    } catch (e) {
      const negado = (e as GeolocationPositionError)?.code === 1
      errorGps.value = negado ? comoDarPermiso() : 'No se pudo leer el GPS. Revisá que la ubicación del celular esté prendida o marcá el lugar en el mapa.'
      return null
    } finally {
      buscandoGps.value = false
    }
  }

  // Si no hay GPS, al menos la zona por IP para acercar el mapa
  async function ubicacionAproximada(): Promise<{ lat: number; lng: number } | null> {
    try {
      return await $fetch<{ lat: number; lng: number } | null>('/api/ubicacion')
    } catch {
      return null
    }
  }

  return { lugar, eligiendoEnMapa, abierto, tipo, errorGps, buscandoGps, pedirGps, ubicacionAproximada }
}

// El permiso negado no se puede volver a pedir desde la página: hay que explicar dónde se activa en cada caso
export function comoDarPermiso(): string {
  const ua = navigator.userAgent
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|; wv\)|TikTok/i.test(ua))
    return 'Este navegador de la app no da la ubicación. Tocá los tres puntos y elegí "Abrir en Chrome" o "Abrir en Safari", o marcá el lugar en el mapa.'
  if (/iPhone|iPad|iPod/.test(ua))
    return 'La ubicación está bloqueada. En Ajustes > Privacidad > Localización, prendela y en Safari elegí "Al usar la app". Después recargá la página. Mientras, marcá el lugar en el mapa.'
  if (/Android/.test(ua))
    return 'La ubicación está bloqueada para esta página. Tocá el candado al lado de la dirección > Permisos > Ubicación > Permitir, y revisá que la ubicación del celular esté prendida. Mientras, marcá el lugar en el mapa.'
  return 'La ubicación está bloqueada para esta página. Tocá el candado al lado de la dirección y permití la ubicación. Mientras, marcá el lugar en el mapa.'
}
