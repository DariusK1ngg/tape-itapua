import { calcularSemaforo, haceTexto, HORA, type ColorSemaforo, type ResultadoSemaforo } from './reglas'
import { NOMBRE_TIPO_RUTA, type AyudaPublica, type Estado, type OficialPublico, type RiesgoPublico, type RutaPublica } from './tipos'

// Resúmenes para compartir y para la página de medios. Sin datos personales: solo lo que ya es público.

export const VENTANA_SEMAFORO_HORAS = 12

export function horaPy(fecha: Date | string): string {
  return new Intl.DateTimeFormat('es-PY', {
    timeZone: 'America/Asuncion', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(fecha)).replace(',', '')
}

export interface BarrioResumen {
  id: string
  nombre: string
  color: ColorSemaforo
  reportes: number
  indice: number
}

export interface ResumenZona {
  tipo: 'distrito' | 'barrio'
  id: string
  nombre: string
  distrito: string
  generado: string
  semaforo: ResultadoSemaforo
  barrios: BarrioResumen[]
  tramos: RutaPublica[]
  riesgoSinReportes: RiesgoPublico[]
  oficiales: OficialPublico[]
  ayuda: AyudaPublica[]
  vehiculos: number
}

function hogaresRecientes(e: Estado, ahora: Date) {
  const desde = ahora.getTime() - VENTANA_SEMAFORO_HORAS * HORA
  return e.hogares.filter((h) => new Date(h.t).getTime() >= desde)
}

export function resumirZona(
  e: Estado,
  zona: { tipo: 'distrito' | 'barrio'; id: string; nombre: string; distrito: string; distritoId: string },
  nombresBarrios: Map<string, string>,
  ahora: Date,
): ResumenZona {
  const hogares = hogaresRecientes(e, ahora).filter((h) => (zona.tipo === 'barrio' ? h.b === zona.id : h.d === zona.id))
  const porBarrio = new Map<string, typeof hogares>()
  for (const h of hogares) if (h.b) porBarrio.set(h.b, [...(porBarrio.get(h.b) ?? []), h])
  const barrios = [...porBarrio]
    .map(([id, lista]) => {
      const s = calcularSemaforo(lista)
      return { id, nombre: nombresBarrios.get(id) ?? 'Barrio', color: s.color, reportes: s.reportes, indice: s.indice }
    })
    .sort((a, b) => b.indice - a.indice)

  const tramos = e.rutas
    .filter((r) => r.d === zona.distritoId)
    .sort((a, b) => +new Date(b.actualizado) - +new Date(a.actualizado))
  const conReporte = new Set(tramos.map((r) => r.riesgoId).filter(Boolean))
  return {
    ...zona,
    generado: ahora.toISOString(),
    semaforo: calcularSemaforo(hogares),
    barrios: zona.tipo === 'barrio' ? [] : barrios,
    tramos,
    riesgoSinReportes: e.riesgo.filter((p) => p.d === zona.distritoId && !conReporte.has(p.id)),
    oficiales: e.oficiales.filter((o) => !o.d || o.d === zona.distritoId),
    ayuda: e.ayuda.filter((a) => a.d === zona.distritoId),
    vehiculos: e.vehiculos.filter((v) => v.distritos.includes(zona.distritoId)).length,
  }
}

const PALABRA_COLOR: Record<ColorSemaforo, string> = {
  rojo: 'la mayoría de los que reportaron está sin servicios o con agua',
  amarillo: 'situación complicada o mezclada',
  verde: 'la mayoría de los que reportaron está bien',
  gris: 'todavía hay pocos reportes de hogares',
}

export function lineaSemaforo(s: ResultadoSemaforo): string {
  if (s.reportes === 0) return 'Sin reportes de hogares en las últimas 12 horas.'
  const pct = (v: number) => `${Math.round(v * 100)} %`
  const base = `${s.reportes} ${s.reportes === 1 ? 'hogar reportó' : 'hogares reportaron'}: ${PALABRA_COLOR[s.color]}.`
  return s.color === 'gris' ? base : `${base} Sin luz ${pct(s.sinLuz)}, sin agua ${pct(s.sinAgua)}, agua de la inundación ${pct(s.aguaCasa)}.`
}

// Nunca dice que un camino está libre: "sin reportes" no es "libre"
export function lineaTramos(tramos: RutaPublica[], ahora: Date): string {
  if (!tramos.length) return 'Sin reportes recientes de rutas o caminos. No quiere decir que estén libres.'
  const primeros = tramos.slice(0, 3).map((r) => `${NOMBRE_TIPO_RUTA[r.tipo].toLowerCase()} (${haceTexto(r.actualizado, ahora)})`)
  const resto = tramos.length > 3 ? ` y ${tramos.length - 3} más` : ''
  return `${tramos.length} ${tramos.length === 1 ? 'tramo con problemas' : 'tramos con problemas'}: ${primeros.join('; ')}${resto}.`
}

export function textoCompartirZona(r: ResumenZona, url: string, ahora: Date): string {
  const lugar = r.tipo === 'barrio' ? `${r.nombre} (${r.distrito})` : r.nombre
  return [
    `${lugar} · ${horaPy(ahora)}`,
    lineaTramos(r.tramos, ahora),
    lineaSemaforo(r.semaforo),
    'Avisos de vecinos, sin verificar. Ante una emergencia llamá al 911.',
    url,
  ].join('\n')
}

export function textoCompartirTramo(t: RutaPublica, distrito: string, url: string, ahora: Date): string {
  const avisos = t.confirmaciones + 1
  return [
    `${NOMBRE_TIPO_RUTA[t.tipo]} · ${distrito}`,
    `Último aviso ${haceTexto(t.actualizado, ahora)} (${horaPy(t.actualizado)}), ${avisos === 1 ? '1 vecino' : `${avisos} vecinos`}.`,
    t.comentario ? `“${t.comentario}”` : null,
    'Aviso de vecinos, sin verificar. No te metas al agua ni cruces un puente cubierto.',
    url,
  ].filter(Boolean).join('\n')
}

export function enlaceWhatsApp(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}

export interface DistritoResumen {
  id: string
  nombre: string
  tramos: number
  color: ColorSemaforo
  reportes: number
  oficiales: number
  ayuda: number
}

// Una línea por distrito, para la portada de páginas por distrito
export function resumirDistritos(e: Estado, distritos: { id: string; nombre: string }[], ahora: Date): DistritoResumen[] {
  const hogares = hogaresRecientes(e, ahora)
  return distritos.map((d) => {
    const s = calcularSemaforo(hogares.filter((h) => h.d === d.id))
    return {
      id: d.id,
      nombre: d.nombre,
      tramos: e.rutas.filter((r) => r.d === d.id).length,
      color: s.color,
      reportes: s.reportes,
      oficiales: e.oficiales.filter((o) => o.d === d.id).length,
      ayuda: e.ayuda.filter((a) => a.d === d.id).length,
    }
  })
}
