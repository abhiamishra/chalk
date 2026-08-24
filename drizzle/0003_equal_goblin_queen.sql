ALTER TABLE "users" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
-- Every user created before this migration predates the admin concept.
-- Promote the bootstrap "admin" user (created by 0002's data migration) so
-- there's always at least one admin able to reach /admin/users afterward.
-- Falls back to the earliest-created user if no "admin" username exists, so
-- this never leaves a database with zero admins.
UPDATE "users" SET "is_admin" = true WHERE "username" = 'admin';
--> statement-breakpoint
UPDATE "users" SET "is_admin" = true
WHERE id = (SELECT id FROM "users" ORDER BY created_at ASC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE is_admin = true);