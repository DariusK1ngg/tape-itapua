CREATE TYPE "public"."contacto" AS ENUM('whatsapp', 'llamada');--> statement-breakpoint
CREATE TYPE "public"."motivo_denuncia" AS ENUM('cobra', 'no_responde', 'otro');--> statement-breakpoint
CREATE TYPE "public"."tipo_ayuda" AS ENUM('albergue', 'agua', 'carga', 'internet', 'comida', 'bano', 'donaciones');--> statement-breakpoint
CREATE TYPE "public"."tipo_oficial" AS ENUM('corte', 'ruta_cerrada', 'ruta_habilitada', 'albergue', 'alerta');--> statement-breakpoint
CREATE TYPE "public"."tipo_vehiculo" AS ENUM('camion', 'camioneta', 'tractor', 'lancha', 'bote', 'moto_agua');--> statement-breakpoint
CREATE TYPE "public"."voto_ayuda" AS ENUM('sigue', 'no_esta');--> statement-breakpoint
CREATE TABLE "avisos_oficiales" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "avisos_oficiales_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" "tipo_oficial" NOT NULL,
	"titulo" varchar(120) NOT NULL,
	"detalle" varchar(400),
	"fuente" varchar(40) NOT NULL,
	"fuente_url" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"distrito_id" varchar(4),
	"vigente_hasta" timestamp with time zone NOT NULL,
	"activo" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "denuncias_vehiculo" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "denuncias_vehiculo_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"vehiculo_id" bigint NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"motivo" "motivo_denuncia" NOT NULL,
	"detalle" varchar(140)
);
--> statement-breakpoint
CREATE TABLE "puntos_ayuda" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "puntos_ayuda_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"vence" timestamp with time zone NOT NULL,
	"dispositivo" varchar(64),
	"ip_hash" varchar(64),
	"nombre" varchar(80) NOT NULL,
	"tipos" "tipo_ayuda"[] NOT NULL,
	"detalle" varchar(200),
	"horario" varchar(80),
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"distrito_id" varchar(4),
	"oficial" boolean DEFAULT false NOT NULL,
	"fuente" text,
	"fuente_url" text,
	"confirmaciones" integer DEFAULT 0 NOT NULL,
	"no_esta" integer DEFAULT 0 NOT NULL,
	"cerrado" boolean DEFAULT false NOT NULL,
	"oculto" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehiculos" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "vehiculos_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"renovado" timestamp with time zone DEFAULT now() NOT NULL,
	"vence" timestamp with time zone NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"tipo" "tipo_vehiculo" NOT NULL,
	"capacidad" varchar(60) NOT NULL,
	"zona" varchar(120) NOT NULL,
	"distritos" varchar(4)[] NOT NULL,
	"horario" varchar(80) NOT NULL,
	"contacto" "contacto" NOT NULL,
	"telefono" varchar(12) NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"verificado" boolean DEFAULT false NOT NULL,
	"denuncias" integer DEFAULT 0 NOT NULL,
	"en_revision" boolean DEFAULT false NOT NULL,
	"oculto" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "votos_ayuda" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "votos_ayuda_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"punto_id" bigint NOT NULL,
	"dispositivo" varchar(64) NOT NULL,
	"ip_hash" varchar(64) NOT NULL,
	"voto" "voto_ayuda" NOT NULL
);
--> statement-breakpoint
ALTER TABLE "denuncias_vehiculo" ADD CONSTRAINT "denuncias_vehiculo_vehiculo_id_vehiculos_id_fk" FOREIGN KEY ("vehiculo_id") REFERENCES "public"."vehiculos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votos_ayuda" ADD CONSTRAINT "votos_ayuda_punto_id_puntos_ayuda_id_fk" FOREIGN KEY ("punto_id") REFERENCES "public"."puntos_ayuda"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "denuncias_vehiculo_idx" ON "denuncias_vehiculo" USING btree ("vehiculo_id","dispositivo");--> statement-breakpoint
CREATE INDEX "ayuda_vence_idx" ON "puntos_ayuda" USING btree ("vence");--> statement-breakpoint
CREATE INDEX "vehiculos_vence_idx" ON "vehiculos" USING btree ("vence");--> statement-breakpoint
CREATE INDEX "votos_ayuda_idx" ON "votos_ayuda" USING btree ("punto_id","dispositivo");