import distritosLista from '#shared/datos/distritos.json'
import { dentro, type Geom } from '#shared/geo'

interface Fc { features: { properties: Record<string, string | number>; geometry: Geom }[] }

const cache = new Map<string, Fc>()

async function leer(nombre: string): Promise<Fc | null> {
  if (cache.has(nombre)) return cache.get(nombre)!
  const datos = await useStorage('assets:geo').getItem<Fc>(nombre)
  if (datos) cache.set(nombre, datos)
  return datos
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
