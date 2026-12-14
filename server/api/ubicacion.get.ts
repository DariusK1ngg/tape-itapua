import { LIMITES_ITAPUA } from '#shared/constantes'

// Ubicación aproximada por IP (la manda Vercel en cada pedido). Sirve para acercar el mapa cuando el celular no da permiso de GPS.
// No se guarda ni se registra.
export default defineEventHandler((event) => {
  setHeader(event, 'Cache-Control', 'private, no-store')
  const lat = Number(getHeader(event, 'x-vercel-ip-latitude'))
  const lng = Number(getHeader(event, 'x-vercel-ip-longitude'))
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null
  // Fuera de Itapúa y alrededores no sirve de nada acercar el mapa ahí
  const b = LIMITES_ITAPUA
  const margen = 0.5
  if (lat < b.latMin - margen || lat > b.latMax + margen || lng < b.lngMin - margen || lng > b.lngMax + margen) return null
  return { lat, lng }
})
