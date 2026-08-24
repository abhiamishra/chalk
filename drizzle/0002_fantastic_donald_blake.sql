CREATE TABLE "user_settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"units" text DEFAULT 'lb' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"onboarding_done" boolean DEFAULT false NOT NULL,
	CONSTRAINT "user_settings_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "user_settings" ADD CONSTRAINT "user_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Bootstrap a "admin" user from the pre-multi-user single settings row (if
-- any existed), so existing plan_days/sessions have an owner to backfill to.
-- The password hash is a placeholder — the admin must run
-- `npm run user:add -- admin` once after migrating to set a real password.
INSERT INTO "users" ("username", "password_hash")
VALUES ('admin', '$2b$10$CwTycUXWue0Thq9StjUM0uJ8ZK0jZ7uWZQxGxPzXlU0S1FSl4C0se')
ON CONFLICT ("username") DO NOTHING;
--> statement-breakpoint
INSERT INTO "user_settings" ("user_id", "units", "timezone", "onboarding_done")
SELECT u.id, COALESCE(s.units, 'lb'), COALESCE(s.timezone, 'UTC'), COALESCE(s.onboarding_done, false)
FROM "users" u
LEFT JOIN "settings" s ON s.id = 1
WHERE u.username = 'admin'
ON CONFLICT ("user_id") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "plan_days" DROP CONSTRAINT "plan_days_weekday_unique";
--> statement-breakpoint
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_date_unique";
--> statement-breakpoint
ALTER TABLE "plan_days" ADD COLUMN "user_id" integer;
--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "user_id" integer;
--> statement-breakpoint
UPDATE "plan_days" SET "user_id" = (SELECT id FROM "users" WHERE username = 'admin') WHERE "user_id" IS NULL;
--> statement-breakpoint
UPDATE "sessions" SET "user_id" = (SELECT id FROM "users" WHERE username = 'admin') WHERE "user_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "plan_days" ALTER COLUMN "user_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "sessions" ALTER COLUMN "user_id" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "plan_days" ADD CONSTRAINT "plan_days_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN IF EXISTS "units";
--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN IF EXISTS "timezone";
--> statement-breakpoint
ALTER TABLE "settings" DROP COLUMN IF EXISTS "onboarding_done";
--> statement-breakpoint
ALTER TABLE "plan_days" ADD CONSTRAINT "plan_days_user_weekday_unique" UNIQUE("user_id","weekday");
--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_date_unique" UNIQUE("user_id","date");
