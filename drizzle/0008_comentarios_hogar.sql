ALTER TABLE "reportes_hogar" ADD COLUMN "comentario_estado" "estado_foto";--> statement-breakpoint
UPDATE "reportes_hogar" SET "comentario_estado" = 'pendiente' WHERE "comentario" IS NOT NULL;
