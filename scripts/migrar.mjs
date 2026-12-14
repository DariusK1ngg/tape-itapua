import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'

// Migraciones con la conexión directa o de sesión (no la de transacciones)
const url = process.env.DATABASE_URL_MIGRAR || process.env.DATABASE_URL
if (!url) throw new Error('Falta DATABASE_URL')
const sql = postgres(url, { max: 1, prepare: false })
await migrate(drizzle(sql), { migrationsFolder: './drizzle' })
const rls = await sql`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`
console.table(rls)
await sql.end()
