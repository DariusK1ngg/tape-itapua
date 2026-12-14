import { resumirZona, type ResumenZona } from '#shared/resumen'
import type { RutaPublica } from '#shared/tipos'
import distritosLista from '#shared/datos/distritos.json'

interface Fc { features: { properties: { id: string; n: string } }[] }

export async function nombresBarrios(distritoId: string): Promise<Map<string, string>> {
  const fc = await useStorage('assets:geo').getItem<Fc>(`b:${distritoId}.json`)
  return new Map((fc?.features ?? []).map((f) => [f.properties.id, f.properties.n]))
}

// tipo "distrito": id de 4 cifras (0701). tipo "barrio": id de 8 cifras del INE (07011042)
export async function resumenDe(tipo: 'distrito' | 'barrio', id: string): Promise<ResumenZona> {
  const distritoId = id.slice(0, 4)
  const distrito = distritosLista.find((d) => d.id === distritoId)
  if (!distrito || (tipo === 'distrito' && id.length !== 4) || (tipo === 'barrio' && !/^07\d{6}$/.test(id))) {
    throw createError({ statusCode: 404, statusMessage: 'No existe esa zona de Itapúa' })
  }
  const [estado, nombres] = await Promise.all([leerEstado(), nombresBarrios(distritoId)])
  const nombre = tipo === 'barrio' ? nombres.get(id) : distrito.nombre
  if (!nombre) throw createError({ statusCode: 404, statusMessage: 'No existe ese barrio' })
  return resumirZona(estado, { tipo, id, nombre, distrito: distrito.nombre, distritoId }, nombres, new Date())
}

export async function tramoDe(id: number): Promise<{ tramo: RutaPublica | null; distrito: string; fotos: number[] }> {
  const estado = await leerEstado()
  const tramo = estado.rutas.find((r) => r.id === id) ?? null
  const distrito = distritosLista.find((d) => d.id === tramo?.d)?.nombre ?? 'Itapúa'
  const fotos = tramo ? (estado.fotos ?? []).filter((f) => f.o === 'ruta' && f.oid === id).map((f) => f.id) : []
  return { tramo, distrito, fotos }
}
