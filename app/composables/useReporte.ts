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
  const tipo = useState<'hogar' | 'ruta' | 'ayuda'>('reporte:tipo', () => 'hogar')
  const errorGps = useState<string | null>('reporte:errorGps', () => null)
  const buscandoGps = useState('reporte:buscandoGps', () => false)

  function pedirGps(): Promise<Lugar | null> {
    errorGps.value = null
    if (!('geolocation' in navigator)) {
      errorGps.value = 'Este celular no tiene GPS disponible. Marcá el lugar en el mapa.'
      return Promise.resolve(null)
    }
    buscandoGps.value = true
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          buscandoGps.value = false
          const l: Lugar = { lat: p.coords.latitude, lng: p.coords.longitude, fuente: 'gps', precision: p.coords.accuracy }
          lugar.value = l
          resolve(l)
        },
        (e) => {
          buscandoGps.value = false
          errorGps.value =
            e.code === e.PERMISSION_DENIED
              ? 'No diste permiso de ubicación. Marcá el lugar en el mapa.'
              : 'No se pudo leer el GPS. Marcá el lugar en el mapa.'
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
      )
    })
  }

  return { lugar, eligiendoEnMapa, abierto, tipo, errorGps, buscandoGps, pedirGps }
}
