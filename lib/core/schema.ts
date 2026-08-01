import { boolean, pgTable, serial, text } from "drizzle-orm/pg-core";

// Single-row settings table (§8). Row id is always 1 — see lib/core/settings.ts.
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  anthropicApiKey: text("anthropic_api_key"), // server-only, never sent to client
  units: text("units").notNull().default("lb"), // 'kg' | 'lb'
  timezone: text("timezone").notNull().default("UTC"), // IANA, e.g. 'America/New_York'
  agentModel: text("agent_model").notNull().default("claude-sonnet-5"),
  onboardingDone: boolean("onboarding_done").notNull().default(false),
});

export type Settings = typeof settings.$inferSelect;
