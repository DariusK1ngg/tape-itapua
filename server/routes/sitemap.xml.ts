import distritos from '#shared/datos/distritos.json'

// Solo páginas que duran: los avisos y barrios cambian cada pocas horas y no sirven en un buscador
export default defineEventHandler((event) => {
  const sitio = useRuntimeConfig().public.siteUrl
  const hoy = new Date().toISOString().slice(0, 10)
  const url = (ruta: string, frecuencia: string, prioridad: string) =>
    `  <url><loc>${sitio}${ruta}</loc><lastmod>${hoy}</lastmod><changefreq>${frecuencia}</changefreq><priority>${prioridad}</priority></url>`
  const filas = [
    url('/', 'hourly', '1.0'),
    url('/d', 'hourly', '0.8'),
    ...distritos.map((d) => url(`/d/${d.id}`, 'hourly', '0.7')),
    url('/datos', 'daily', '0.5'),
    url('/privacidad', 'yearly', '0.2'),
  ]
  setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${filas.join('\n')}
</urlset>
`
})
