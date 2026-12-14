export const MIN = 60_000
export const HORA = 60 * MIN

export const RUTA = {
  vidaHoras: 3,
  vidaTrasLibreHoras: 1,
  libresParaCerrar: 3,
  radioUnirMetros: 250,
} as const

export interface EstadoRuta {
  actualizado: Date
  vence: Date
  confirmaciones: number
  libres: number
  cerrado: boolean
}

export function nuevaRuta(ahora: Date): EstadoRuta {
  return { actualizado: ahora, vence: new Date(ahora.getTime() + RUTA.vidaHoras * HORA), confirmaciones: 0, libres: 0, cerrado: false }
}

// "Sigue así" renueva las 3 horas. "Ya está libre" acorta la vida y, sumando votos, lo cierra.
export function aplicarVoto(r: EstadoRuta, voto: 'sigue' | 'libre', ahora: Date): EstadoRuta {
  if (r.cerrado) return r
  if (voto === 'sigue') {
    return { ...r, actualizado: ahora, vence: new Date(ahora.getTime() + RUTA.vidaHoras * HORA), confirmaciones: r.confirmaciones + 1 }
  }
  const libres = r.libres + 1
  const tope = new Date(ahora.getTime() + RUTA.vidaTrasLibreHoras * HORA)
  const cerrado = libres >= RUTA.libresParaCerrar || (libres >= 2 && libres > r.confirmaciones)
  return { ...r, libres, vence: r.vence < tope ? r.vence : tope, cerrado }
}

export function rutaVigente(r: Pick<EstadoRuta, 'vence' | 'cerrado'>, ahora: Date): boolean {
  return !r.cerrado && r.vence.getTime() > ahora.getTime()
}

// Qué tan firme es el reporte, para la opacidad del marcador
export function pesoRuta(r: Pick<EstadoRuta, 'confirmaciones' | 'libres'>): number {
  if (r.libres === 0) return 1
  return r.libres > r.confirmaciones ? 0.5 : 0.75
}

export function distanciaMetros(a: [number, number], b: [number, number]): number {
  const R = 6_371_000
  const rad = Math.PI / 180
  const dLat = (b[0] - a[0]) * rad
  const dLng = (b[1] - a[1]) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// ~100 m: lo que se muestra en público de un hogar
export function redondearPublico(v: number): number {
  return Math.round(v * 1000) / 1000
}

export function haceTexto(fecha: Date | string | number, ahora: Date = new Date()): string {
  const ms = ahora.getTime() - new Date(fecha).getTime()
  const min = Math.floor(ms / MIN)
  if (min < 1) return 'recién'
  if (min < 60) return `hace ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) {
    const resto = min % 60
    return resto >= 10 && h < 3 ? `hace ${h} h ${resto} min` : `hace ${h} h`
  }
  const d = Math.floor(h / 24)
  return d === 1 ? 'hace 1 día' : `hace ${d} días`
}

export function faltaTexto(fecha: Date | string, ahora: Date = new Date()): string {
  const min = Math.max(0, Math.ceil((new Date(fecha).getTime() - ahora.getTime()) / MIN))
  if (min < 60) return `en ${min} min`
  const h = Math.floor(min / 60)
  const resto = min % 60
  return resto ? `en ${h} h ${resto} min` : `en ${h} h`
}

// Semáforo por barrio o distrito
export type ColorSemaforo = 'rojo' | 'amarillo' | 'verde' | 'gris'

export interface DatoHogar {
  luz: boolean
  agua: 'si' | 'poca' | 'no'
  aguaCasa: 'no' | 'calle' | 'adentro'
  senal: 'buena' | 'intermitente' | 'sin'
}

export const SEMAFORO = {
  minimoReportes: 3,
  pesos: { luz: 0.4, agua: 0.25, aguaCasa: 0.25, senal: 0.1 },
  rojo: 0.6,
  amarillo: 0.3,
} as const

export interface ResultadoSemaforo {
  color: ColorSemaforo
  reportes: number
  sinLuz: number
  sinAgua: number
  aguaCasa: number
  senalMala: number
  indice: number
}

export function calcularSemaforo(datos: DatoHogar[]): ResultadoSemaforo {
  const n = datos.length
  if (n === 0) return { color: 'gris', reportes: 0, sinLuz: 0, sinAgua: 0, aguaCasa: 0, senalMala: 0, indice: 0 }
  let luz = 0, agua = 0, casa = 0, senal = 0
  for (const d of datos) {
    if (!d.luz) luz++
    agua += d.agua === 'no' ? 1 : d.agua === 'poca' ? 0.5 : 0
    casa += d.aguaCasa === 'adentro' ? 1 : d.aguaCasa === 'calle' ? 0.5 : 0
    senal += d.senal === 'sin' ? 1 : d.senal === 'intermitente' ? 0.5 : 0
  }
  const r = { sinLuz: luz / n, sinAgua: agua / n, aguaCasa: casa / n, senalMala: senal / n }
  const p = SEMAFORO.pesos
  const indice = p.luz * r.sinLuz + p.agua * r.sinAgua + p.aguaCasa * r.aguaCasa + p.senal * r.senalMala
  const color: ColorSemaforo =
    n < SEMAFORO.minimoReportes ? 'gris' : indice >= SEMAFORO.rojo ? 'rojo' : indice >= SEMAFORO.amarillo ? 'amarillo' : 'verde'
  return { color, reportes: n, ...r, indice }
}
