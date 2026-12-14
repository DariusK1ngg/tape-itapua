import { resumirDistritos } from '#shared/resumen'
import distritos from '#shared/datos/distritos.json'

// Imagen para la vista previa de WhatsApp: /og/distrito/0701.png, /og/barrio/07011042.png, /og/tramo/12.png, /og/itapua/estado.png
export default defineEventHandler(async (event) => {
  const tipo = getRouterParam(event, 'tipo')
  const id = getRouterParam(event, 'archivo')?.replace(/\.png$/, '') ?? ''
  if (tipo === 'itapua' && id === 'estado') {
    const ahora = new Date()
    setHeader(event, 'Content-Type', 'image/png')
    setHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=600')
    return aPng(svgItapua(resumirDistritos(await leerEstado(), distritos, ahora), ahora))
  }
  if (!/^\d{1,10}$/.test(id) || !['distrito', 'barrio', 'tramo'].includes(tipo ?? '')) {
    throw createError({ statusCode: 404, statusMessage: 'No encontrado' })
  }
  const ahora = new Date()
  let svg: string
  if (tipo === 'tramo') {
    const { tramo, distrito } = await tramoDe(Number(id))
    svg = svgTramo(tramo, distrito, ahora)
  } else {
    svg = svgZona(await resumenDe(tipo as 'distrito' | 'barrio', id), ahora)
  }
  setHeader(event, 'Content-Type', 'image/png')
  setHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=300, stale-while-revalidate=600')
  return aPng(svg)
})
