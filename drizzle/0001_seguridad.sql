-- RLS activo en todas las tablas y sin políticas para anon/authenticated:
-- nadie puede leer ni escribir con la clave pública. Todo pasa por el servidor de Nuxt,
-- que valida con Zod y se conecta con un rol que no depende de RLS.
ALTER TABLE "reportes_hogar" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reportes_ruta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "votos_ruta" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "puntos_riesgo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "limites" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "registro_moderacion" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "reportes_hogar", "reportes_ruta", "votos_ruta", "puntos_riesgo", "limites", "roles", "registro_moderacion" FROM anon, authenticated;
