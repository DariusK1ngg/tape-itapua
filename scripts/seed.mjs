import { readFileSync } from 'node:fs'
import postgres from 'postgres'

// Carga o actualiza los puntos de riesgo conocidos. Se puede correr varias veces.
// En Vercel corre antes del build. Usa el pooler (IPv4); la conexión directa de Supabase es solo IPv6.
const url = process.env.DATABASE_URL_MIGRAR || process.env.POSTGRES_URL || process.env.DATABASE_URL
if (!url) {
  console.log('Sin URL de base: se saltea')
  process.exit(0)
}
const limpia = new URL(url)
limpia.search = ''
const sql = postgres(limpia.toString(), { max: 1, prepare: false, ssl: 'require' })
const puntos = JSON.parse(readFileSync('server/datos/riesgo.json', 'utf8'))

for (const p of puntos) {
  await sql`
    insert into puntos_riesgo (id, nombre, detalle, lat, lng, distrito_id, ruta, fuente, a_verificar)
    values (${p.id}, ${p.nombre}, ${p.detalle}, ${p.lat}, ${p.lng}, ${p.distritoId}, ${p.ruta}, ${p.fuente}, ${p.aVerificar})
    on conflict (id) do update set nombre = excluded.nombre, detalle = excluded.detalle, lat = excluded.lat,
      lng = excluded.lng, distrito_id = excluded.distrito_id, ruta = excluded.ruta, fuente = excluded.fuente`
}
console.log(`${puntos.length} puntos de riesgo cargados`)
await sql.end()
