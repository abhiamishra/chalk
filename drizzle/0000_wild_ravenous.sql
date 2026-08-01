CREATE TABLE "settings" (
	"id" serial PRIMARY KEY NOT NULL,
	"anthropic_api_key" text,
	"units" text DEFAULT 'lb' NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"agent_model" text DEFAULT 'claude-sonnet-5' NOT NULL,
	"onboarding_done" boolean DEFAULT false NOT NULL
);
