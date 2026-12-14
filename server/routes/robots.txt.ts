export default defineEventHandler((event) => {
  const sitio = useRuntimeConfig().public.siteUrl
  setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return `User-agent: *
Allow: /
Allow: /api/datos/
Allow: /api/estado
Disallow: /panel
Disallow: /api/

Sitemap: ${sitio}/sitemap.xml
`
})
