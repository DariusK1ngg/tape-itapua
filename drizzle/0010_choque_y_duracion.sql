ALTER TYPE "public"."tipo_ruta" ADD VALUE 'choque';--> statement-breakpoint
ALTER TABLE "puntos_ayuda" ADD COLUMN "confirmado" timestamp with time zone;