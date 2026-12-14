import distritosLista from '#shared/datos/distritos.json'

type Anillo = number[][]
type Geom = { type: 'Polygon'; coordinates: Anillo[] } | { type: 'MultiPolygon'; coordinates: Anillo[][] }
interface Fc { features: { properties: Record<string, string | number>; geometry: Geom }[] }

const cache = new Map<string, Fc>()

async function leer(nombre: string): Promise<Fc | null> {
  if (cache.has(nombre)) return cache.get(nombre)!
  const datos = await useStorage('assets:geo').getItem<Fc>(nombre)
  if (datos) cache.set(nombre, datos)
  return datos
}

function dentroAnillo(x: number, y: number, r: Anillo): boolean {
  let dentro = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i] as [number, number]
    const [xj, yj] = r[j] as [number, number]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
  }
  return dentro
}

export function dentro(lng: number, lat: number, g: Geom): boolean {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
  return polys.some((p) => p[0] && dentroAnillo(lng, lat, p[0]) && !p.slice(1).some((h) => dentroAnillo(lng, lat, h)))
}

export async function ubicar(lat: number, lng: number): Promise<{ distritoId: string | null; barrioId: string | null }> {
  const candidatos = distritosLista.filter(
    (d) => lng >= d.bbox[0]! && lat >= d.bbox[1]! && lng <= d.bbox[2]! && lat <= d.bbox[3]!,
  )
  const distritos = await leer('distritos.json')
  let distritoId: string | null = null
  for (const c of candidatos) {
    const f = distritos?.features.find((x) => x.properties.id === c.id)
    if (f && dentro(lng, lat, f.geometry)) { distritoId = c.id; break }
  }
  if (!distritoId) return { distritoId: null, barrioId: null }
  const barrios = await leer(`b:${distritoId}.json`)
  const b = barrios?.features.find((x) => dentro(lng, lat, x.geometry))
  return { distritoId, barrioId: b ? String(b.properties.id) : null }
}
