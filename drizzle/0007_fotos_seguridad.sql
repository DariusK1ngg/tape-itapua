ALTER TABLE "fotos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
REVOKE ALL ON "fotos" FROM anon, authenticated;
