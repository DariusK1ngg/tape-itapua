-- Realtime: canal privado "itapua". Cualquiera puede escuchar; nadie puede publicar con la clave pública.
-- El servidor publica con la service role, que no pasa por RLS.
DROP POLICY IF EXISTS "tape: escuchar canal itapua" ON "realtime"."messages";--> statement-breakpoint
CREATE POLICY "tape: escuchar canal itapua" ON "realtime"."messages"
  FOR SELECT TO anon, authenticated
  USING ((SELECT realtime.topic()) = 'itapua' AND extension = 'broadcast');
