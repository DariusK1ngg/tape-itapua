import lista from '#shared/datos/distritos.json'

export interface Distrito {
  id: string
  nombre: string
  centro: [number, number]
  bbox: [number, number, number, number]
}

export const DISTRITOS = lista as unknown as Distrito[]
export const ENCARNACION = DISTRITOS.find((d) => d.id === '0701')!

export function distritoPorId(id: string | null | undefined): Distrito | undefined {
  return id ? DISTRITOS.find((d) => d.id === id) : undefined
}

// Aproximado por caja: alcanza para el selector y los teléfonos
export function distritoEn(lat: number, lng: number): Distrito | undefined {
  const dentro = DISTRITOS.filter((d) => lng >= d.bbox[0] && lat >= d.bbox[1] && lng <= d.bbox[2] && lat <= d.bbox[3])
  if (!dentro.length) return undefined
  return dentro
    .map((d) => ({ d, dist: (d.centro[0] - lat) ** 2 + (d.centro[1] - lng) ** 2 }))
    .sort((a, b) => a.dist - b.dist)[0]!.d
}
