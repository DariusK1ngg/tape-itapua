ALTER TABLE "puntos_ayuda" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "votos_ayuda" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "vehiculos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "denuncias_vehiculo" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "avisos_oficiales" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "puntos_ayuda", "votos_ayuda", "vehiculos", "denuncias_vehiculo", "avisos_oficiales" FROM anon, authenticated;
