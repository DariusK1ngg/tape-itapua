CREATE TYPE "public"."estado_foto" AS ENUM('pendiente', 'aprobada', 'rechazada');--> statement-breakpoint
CREATE TYPE "public"."objeto_foto" AS ENUM('ruta', 'hogar', 'ayuda', 'vehiculo');--> statement-breakpoint
CREATE TABLE "fotos" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "fotos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"objeto" "objeto_foto" NOT NULL,
	"objeto_id" bigint NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"archivo" varchar(120) NOT NULL,
	"bytes" integer NOT NULL,
	"estado" "estado_foto" DEFAULT 'pendiente' NOT NULL,
	"revisado" timestamp with time zone,
	"revisor" uuid
);
--> statement-breakpoint
CREATE INDEX "fotos_objeto_idx" ON "fotos" USING btree ("objeto","objeto_id");--> statement-breakpoint
CREATE INDEX "fotos_estado_idx" ON "fotos" USING btree ("estado","creado");