CREATE TABLE "allowed_users" (
	"id" serial PRIMARY KEY,
	"name" text NOT NULL UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "allowed_users" ("name") VALUES ('BManess'), ('Nosh') ON CONFLICT ("name") DO NOTHING;
