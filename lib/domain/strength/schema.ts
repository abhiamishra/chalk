import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";
import { users } from "../../core/schema";

// weekday follows JS Date#getDay(): 0 = Sunday ... 6 = Saturday.
export const planDays = pgTable(
  "plan_days",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    name: text("name").notNull(),
    isRest: boolean("is_rest").notNull().default(false),
  },
  (table) => [unique("plan_days_user_weekday_unique").on(table.userId, table.weekday)],
);

export const planExercises = pgTable("plan_exercises", {
  id: serial("id").primaryKey(),
  planDayId: integer("plan_day_id")
    .notNull()
    .references(() => planDays.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  orderIndex: integer("order_index").notNull().default(0),
  targetSets: integer("target_sets").notNull(),
  targetReps: integer("target_reps").notNull(),
  targetWeight: numeric("target_weight", { mode: "number" }),
});

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    name: text("name").notNull(),
    overallRpe: numeric("overall_rpe", { mode: "number" }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [unique("sessions_user_date_unique").on(table.userId, table.date)],
);

export const sessionExercises = pgTable(
  "session_exercises",
  {
    id: serial("id").primaryKey(),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    orderIndex: integer("order_index").notNull().default(0),
    sourcePlanExerciseId: integer("source_plan_exercise_id").references(() => planExercises.id, {
      onDelete: "set null",
    }),
  },
  // getPreviousPerformance matches exercises across sessions by normalized name;
  // this functional index serves that lower(trim(name)) lookup.
  (table) => [
    index("session_exercises_name_lower_idx").on(sql`lower(trim(${table.name}))`),
  ],
);

export const sets = pgTable("sets", {
  id: serial("id").primaryKey(),
  sessionExerciseId: integer("session_exercise_id")
    .notNull()
    .references(() => sessionExercises.id, { onDelete: "cascade" }),
  setNumber: integer("set_number").notNull(),
  weight: numeric("weight", { mode: "number" }),
  reps: integer("reps"),
  rpe: numeric("rpe", { mode: "number" }),
  completed: boolean("completed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type PlanDay = typeof planDays.$inferSelect;
export type PlanExercise = typeof planExercises.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type SessionExercise = typeof sessionExercises.$inferSelect;
export type SetRow = typeof sets.$inferSelect;
