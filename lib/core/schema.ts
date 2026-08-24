import { boolean, integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

// Users are created only by the admin script (scripts/add-user.ts) — no signup UI.
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// Single-row global settings (row id is always 1 — see lib/core/settings.ts).
// The Anthropic key and model are shared across all users: one bill.
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  anthropicApiKey: text("anthropic_api_key"), // server-only, never sent to client
  agentModel: text("agent_model").notNull().default("claude-sonnet-5"),
});

// Per-user preferences — one row per user, created lazily on first read.
export const userSettings = pgTable("user_settings", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  units: text("units").notNull().default("lb"), // 'kg' | 'lb'
  timezone: text("timezone").notNull().default("UTC"), // IANA, e.g. 'America/New_York'
  onboardingDone: boolean("onboarding_done").notNull().default(false),
});

export type User = typeof users.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
