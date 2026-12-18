import type { TipoRuta } from './constantes'

export const MIN = 60_000
export const HORA = 60 * MIN

// Cuánto se ve en el mapa un aviso, una casa, un punto de ayuda o un vehículo sin que nadie lo renueve
export const DURACION_HORAS = 48
export const HOGAR = { vidaHoras: DURACION_HORAS } as const

export const RUTA = {
  vidaHoras: DURACION_HORAS,
  // Un choque se despeja en el día: no tiene que quedar tanto como el agua o un árbol caído
  vidaChoqueHoras: 6,
  vidaTrasLibreHoras: 1,
  libresParaCerrar: 3,
  radioUnirMetros: 250,
} as const

export const vidaRuta = (tipo?: TipoRuta) => (tipo === 'choque' ? RUTA.vidaChoqueHoras : RUTA.vidaHoras)

export interface EstadoRuta {
  tipo?: TipoRuta
  actualizado: Date
  vence: Date
  confirmaciones: number
  libres: number
  cerrado: boolean
}

export function nuevaRuta(ahora: Date, tipo?: TipoRuta): EstadoRuta {
  return { tipo, actualizado: ahora, vence: new Date(ahora.getTime() + vidaRuta(tipo) * HORA), confirmaciones: 0, libres: 0, cerrado: false }
}

const masLejana = (a: Date, b: Date) => (a > b ? a : b)

// "Sigue así" renueva el plazo. "Ya está libre" acorta la vida y, sumando votos, lo cierra.
// Un plazo más largo que el normal lo puso la moderación: confirmar no lo acorta y un solo "libre" tampoco.
export function aplicarVoto(r: EstadoRuta, voto: 'sigue' | 'libre', ahora: Date): EstadoRuta {
  if (r.cerrado) return r
  const vida = vidaRuta(r.tipo) * HORA
  if (voto === 'sigue') {
    return { ...r, actualizado: ahora, vence: masLejana(r.vence, new Date(ahora.getTime() + vida)), confirmaciones: r.confirmaciones + 1 }
  }
  const libres = r.libres + 1
  const extendida = r.vence.getTime() - r.actualizado.getTime() > vida
  const tope = new Date(ahora.getTime() + RUTA.vidaTrasLibreHoras * HORA)
  const cerrado = libres >= RUTA.libresParaCerrar || (libres >= 2 && libres > r.confirmaciones)
  return { ...r, libres, vence: extendida || r.vence < tope ? r.vence : tope, cerrado }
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
  if (h >= 48) return `en ${Math.round(h / 24)} días`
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

// Puntos de ayuda: se borran solos si nadie los confirma
export const AYUDA = { vidaHoras: DURACION_HORAS, noEstaParaCerrar: 2 } as const

export interface EstadoAyuda {
  vence: Date
  confirmaciones: number
  noEsta: number
  cerrado: boolean
}

export function aplicarVotoAyuda(p: EstadoAyuda, voto: 'sigue' | 'no_esta', ahora: Date): EstadoAyuda {
  if (p.cerrado) return p
  if (voto === 'sigue') {
    return { ...p, confirmaciones: p.confirmaciones + 1, vence: masLejana(p.vence, new Date(ahora.getTime() + AYUDA.vidaHoras * HORA)) }
  }
  const noEsta = p.noEsta + 1
  return { ...p, noEsta, cerrado: noEsta >= AYUDA.noEstaParaCerrar && noEsta > p.confirmaciones }
}

// Vehículos: el dueño renueva el ofrecimiento desde el mismo celular.
// Con 3 denuncias de celulares distintos se oculta hasta que la moderación lo revise.
export const VEHICULO = { vidaHoras: DURACION_HORAS, denunciasParaOcultar: 3 } as const

export interface EstadoVehiculo {
  vence: Date
  denuncias: number
  enRevision: boolean
  oculto: boolean
}

export function renovarVehiculo(v: EstadoVehiculo, ahora: Date): EstadoVehiculo {
  return { ...v, vence: masLejana(v.vence, new Date(ahora.getTime() + VEHICULO.vidaHoras * HORA)) }
}

export function denunciarVehiculo(v: EstadoVehiculo): EstadoVehiculo {
  const denuncias = v.denuncias + 1
  return { ...v, denuncias, enRevision: v.enRevision || denuncias >= VEHICULO.denunciasParaOcultar }
}

export function vehiculoVisible(v: EstadoVehiculo, ahora: Date): boolean {
  return !v.oculto && !v.enRevision && v.vence.getTime() > ahora.getTime()
}

// Mismo cálculo que hace el INSERT de server/utils/antiabuso.ts, para poder probarlo
export function contarEnvio(previo: { ventana: Date; cuenta: number } | null, ahora: Date, segundos: number) {
  if (!previo || previo.ventana.getTime() < ahora.getTime() - segundos * 1000) return { ventana: ahora, cuenta: 1 }
  return { ventana: previo.ventana, cuenta: previo.cuenta + 1 }
}
