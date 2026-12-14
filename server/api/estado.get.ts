const estadoCacheado = defineCachedFunction(() => leerEstado(), {
  name: 'estado',
  maxAge: 8,
  swr: true,
  getKey: () => 'todo',
})

export default defineEventHandler(async (event) => {
  // La CDN de Vercel sirve la misma respuesta a todos durante 10 s: miles de mapas abiertos no tocan la base.
  setHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=10, stale-while-revalidate=50')
  return estadoCacheado()
})
