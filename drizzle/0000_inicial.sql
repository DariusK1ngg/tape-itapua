CREATE TYPE "public"."agua_casa" AS ENUM('no', 'calle', 'adentro');--> statement-breakpoint
CREATE TYPE "public"."agua" AS ENUM('si', 'poca', 'no');--> statement-breakpoint
CREATE TYPE "public"."operadora" AS ENUM('Tigo', 'Personal', 'Claro');--> statement-breakpoint
CREATE TYPE "public"."rol" AS ENUM('moderador', 'admin');--> statement-breakpoint
CREATE TYPE "public"."senal" AS ENUM('buena', 'intermitente', 'sin');--> statement-breakpoint
CREATE TYPE "public"."tipo_ruta" AS ENUM('agua', 'cortado', 'puente', 'arbol', 'tierra');--> statement-breakpoint
CREATE TYPE "public"."voto_ruta" AS ENUM('sigue', 'libre');--> statement-breakpoint
CREATE TABLE "limites" (
	"clave" varchar(80) NOT NULL,
	"ventana" timestamp with time zone NOT NULL,
	"cuenta" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "limites_clave_ventana_pk" PRIMARY KEY("clave","ventana")
);
--> statement-breakpoint
CREATE TABLE "puntos_riesgo" (
	"id" integer PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"detalle" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"distrito_id" varchar(4) NOT NULL,
	"ruta" varchar(16),
	"fuente" text NOT NULL,
	"a_verificar" boolean DEFAULT true NOT NULL,
	"activo" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registro_moderacion" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "registro_moderacion_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"accion" varchar(40) NOT NULL,
	"objeto" varchar(40) NOT NULL,
	"objeto_id" varchar(40) NOT NULL,
	"detalle" text DEFAULT null
);
--> statement-breakpoint
CREATE TABLE "reportes_hogar" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reportes_hogar_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"distrito_id" varchar(4),
	"barrio_id" varchar(8),
	"luz" boolean NOT NULL,
	"luz_desde" varchar(8),
	"agua" "agua" NOT NULL,
	"agua_casa" "agua_casa" NOT NULL,
	"senal" "senal" NOT NULL,
	"operadora" "operadora" NOT NULL,
	"comentario" varchar(140),
	"origen" varchar(16) DEFAULT 'formulario' NOT NULL,
	"oculto" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reportes_ruta" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reportes_ruta_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL,
	"vence" timestamp with time zone NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"tipo" "tipo_ruta" NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"distrito_id" varchar(4),
	"comentario" varchar(140),
	"confirmaciones" integer DEFAULT 0 NOT NULL,
	"libres" integer DEFAULT 0 NOT NULL,
	"cerrado" boolean DEFAULT false NOT NULL,
	"oculto" boolean DEFAULT false NOT NULL,
	"riesgo_id" integer
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"usuario_id" uuid PRIMARY KEY NOT NULL,
	"rol" "rol" DEFAULT 'moderador' NOT NULL,
	"creado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "votos_ruta" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "votos_ruta_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"ruta_id" bigint NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"voto" "voto_ruta" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "votos_ruta" ADD CONSTRAINT "votos_ruta_ruta_id_reportes_ruta_id_fk" FOREIGN KEY ("ruta_id") REFERENCES "public"."reportes_ruta"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "hogar_creado_idx" ON "reportes_hogar" USING btree ("creado" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "hogar_dispositivo_idx" ON "reportes_hogar" USING btree ("dispositivo","creado" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "ruta_vence_idx" ON "reportes_ruta" USING btree ("vence");--> statement-breakpoint
CREATE INDEX "votos_ruta_idx" ON "votos_ruta" USING btree ("ruta_id","dispositivo");