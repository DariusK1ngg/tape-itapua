import { resumirDistritos } from '#shared/resumen'
import distritos from '#shared/datos/distritos.json'

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=60')
  const estado = await leerEstado()
  const ahora = new Date()
  return { generado: ahora.toISOString(), distritos: resumirDistritos(estado, distritos, ahora), oficialesGenerales: estado.oficiales.filter((o) => !o.d).length }
})
