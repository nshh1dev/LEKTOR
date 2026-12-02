CREATE TABLE "isbn_scan_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"correcta" boolean NOT NULL,
	"fecha_creacion" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "publications" ADD COLUMN "isbn_escaner" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "publications" ADD COLUMN "duracion_publicacion_segundos" integer;--> statement-breakpoint
CREATE INDEX "isbn_scan_events_fecha_idx" ON "isbn_scan_events" USING btree ("fecha_creacion");