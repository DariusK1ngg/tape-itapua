import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import { migrate } from 'drizzle-orm/postgres-js/migrator'

// En Vercel corre antes del build. Usa el pooler (IPv4); la conexión directa de Supabase es solo IPv6.
const url = process.env.DATABASE_URL_MIGRAR || process.env.POSTGRES_URL || process.env.DATABASE_URL
if (!url) {
  console.log('Sin URL de base: se saltea')
  process.exit(0)
}
const limpia = new URL(url)
limpia.search = ''
const sql = postgres(limpia.toString(), { max: 1, prepare: false, ssl: 'require' })
await migrate(drizzle(sql), { migrationsFolder: './drizzle' })
const rls = await sql`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by 1`
console.table(rls)
await sql.end()
