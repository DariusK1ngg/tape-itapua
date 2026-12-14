import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import * as schema from '../db/schema'

let instancia: ReturnType<typeof crear> | undefined

function crear() {
  const url = process.env.DATABASE_URL
  if (!url) throw createError({ statusCode: 503, statusMessage: 'Base de datos no configurada' })
  // Pooler de transacciones de Supabase: sin sentencias preparadas y pocas conexiones por función
  const cliente = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 8 })
  return { sql: cliente, db: drizzle(cliente, { schema, casing: 'snake_case' }) }
}

export function usarDb() {
  instancia ??= crear()
  return instancia
}

export { schema }
