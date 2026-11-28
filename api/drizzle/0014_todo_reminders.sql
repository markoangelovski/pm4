ALTER TABLE "todos" ADD COLUMN "remind_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "todos" ADD COLUMN "reminded_at" timestamp with time zone;