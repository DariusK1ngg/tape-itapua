-- Los contadores son efímeros: se vacían para poder cambiar la clave primaria
TRUNCATE "limites";--> statement-breakpoint
ALTER TABLE "limites" DROP CONSTRAINT "limites_clave_ventana_pk";--> statement-breakpoint
ALTER TABLE "limites" ADD PRIMARY KEY ("clave");--> statement-breakpoint
ALTER TABLE "limites" ADD COLUMN "segundos" integer DEFAULT 60 NOT NULL;
