export default defineEventHandler(async (event) => {
  // La CDN de Vercel sirve la misma respuesta a todos durante 10 s: miles de mapas abiertos no tocan la base.
  setHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=20')
  return leerEstado()
})
