import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import * as schema from '../db/schema'

// La URL de la integración trae parámetros propios (supa=...) que Postgres no reconoce
export function limpiarUrl(url: string) {
  const u = new URL(url)
  u.search = ''
  return u.toString()
}

let instancia: ReturnType<typeof crear> | undefined

function crear() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) throw createError({ statusCode: 503, statusMessage: 'Base de datos no configurada' })
  const ca = process.env.DATABASE_CA_CERT?.replace(/\\n/g, '\n')
  const ssl = ca ? { rejectUnauthorized: true, ca } : 'require'
  // Pooler de transacciones de Supabase: sin sentencias preparadas. El máximo cubre las 6 consultas en paralelo
  // de /api/estado: si postgres-js encola dos en la misma conexión, el pooler se traba.
  const cliente = postgres(limpiarUrl(url), { prepare: false, max: 8, idle_timeout: 20, connect_timeout: 8, ssl })
  return { sql: cliente, db: drizzle(cliente, { schema, casing: 'snake_case' }) }
}

export function usarDb() {
  instancia ??= crear()
  return instancia
}

export { schema }
