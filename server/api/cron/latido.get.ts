// Corre una vez por día (vercel.json). Mantiene viva la base del plan gratis y limpia contadores viejos.
export default defineEventHandler(async () => {
  const { sql } = usarDb()
  await sql`delete from limites where ventana < now() - interval '1 day'`
  const [fila] = await sql<{ n: number }[]>`select count(*)::int as n from reportes_ruta where vence > now()`
  return { ok: true, rutasVigentes: fila?.n ?? 0 }
})
