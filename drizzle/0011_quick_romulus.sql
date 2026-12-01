ALTER TABLE "publications" ALTER COLUMN "isbn_escaner" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "publications" ALTER COLUMN "isbn_escaner" DROP NOT NULL;--> statement-breakpoint
UPDATE "publications" SET "isbn_escaner" = NULL WHERE "isbn_escaner" = false;
