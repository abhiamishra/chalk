import { and, asc, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db } from "../../core/db";
import { getUserSettings } from "../../core/settings";
import { getTodayInTimezone } from "../../core/time";
import { getPlanDayByWeekday, type PlanDayWithExercises } from "./planDays";
import {
  sessionExercises,
  sessions,
  sets,
  type Session,
  type SessionExercise,
  type SetRow,
} from "./schema";

export type SessionWithDetails = Session & {
  exercises: (SessionExercise & { sets: SetRow[] })[];
};

export type TodayResult =
  | { status: "rest"; date: string; planDayName: string }
  | { status: "session"; session: SessionWithDetails };

// Ownership subqueries: every mutation on a session/exercise/set is scoped up
// the chain to sessions.user_id, so a guessed id from another user is a no-op.
function ownedSessionIds(userId: number) {
  return db.select({ id: sessions.id }).from(sessions).where(eq(sessions.userId, userId));
}

function ownedSessionExerciseIds(userId: number) {
  return db
    .select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(inArray(sessionExercises.sessionId, ownedSessionIds(userId)));
}

/**
 * Today's session per CLAUDE.md §6: returns the user's existing session for
 * today's calendar date (in their timezone) if one exists; otherwise, if
 * today's plan day is a rest day (or has no exercises), returns a rest state
 * without creating anything; otherwise creates the session by copying today's
 * plan day and returns it.
 */
export async function getTodaySessionOrRest(userId: number): Promise<TodayResult> {
  const settings = await getUserSettings(userId);
  const { date, weekday } = getTodayInTimezone(settings.timezone);

  const existing = await getSessionByDate(userId, date);
  if (existing) {
    return { status: "session", session: existing };
  }

  const planDay = await getPlanDayByWeekday(userId, weekday);
  const isRestDay = !planDay || planDay.isRest || planDay.exercises.length === 0;

  if (isRestDay) {
    return { status: "rest", date, planDayName: planDay?.name ?? "Rest" };
  }

  const session = await createSessionFromPlan(userId, date, planDay);
  return { status: "session", session };
}

/** Whether today's plan day is a rest day, independent of whether a session
 * already exists. Lets the card offer "back to rest day" for a session that was
 * force-created (start anyway / load a different day) on an actual rest day —
 * getTodaySessionOrRest can't tell you this once the session exists. */
export async function isTodayRestDay(userId: number): Promise<boolean> {
  const settings = await getUserSettings(userId);
  const { weekday } = getTodayInTimezone(settings.timezone);
  const planDay = await getPlanDayByWeekday(userId, weekday);
  return !planDay || planDay.isRest || planDay.exercises.length === 0;
}

export type LoadPlanDayResult =
  | { status: "loaded"; session: SessionWithDetails }
  | { status: "invalid-day" }
  | { status: "already-logged" };

/** Loads a different weekday's planned workout into today's session (§6 mirror:
 * the plan is only ever copied from, never touched). Creates today's session if
 * absent; if it exists with nothing logged, replaces its name and exercises;
 * refuses once any set is completed so logged work can't be discarded. */
export async function loadPlanDayIntoToday(userId: number, weekday: number): Promise<LoadPlanDayResult> {
  const settings = await getUserSettings(userId);
  const { date } = getTodayInTimezone(settings.timezone);

  const planDay = await getPlanDayByWeekday(userId, weekday);
  if (!planDay || planDay.isRest || planDay.exercises.length === 0) {
    return { status: "invalid-day" };
  }

  const existing = await getSessionByDate(userId, date);
  if (!existing) {
    return { status: "loaded", session: await createSessionFromPlan(userId, date, planDay) };
  }

  const hasLoggedSet = existing.exercises.some((exercise) => exercise.sets.some((set) => set.completed));
  if (hasLoggedSet) {
    return { status: "already-logged" };
  }

  await db.delete(sessionExercises).where(eq(sessionExercises.sessionId, existing.id));
  const [updated] = await db
    .update(sessions)
    .set({ name: planDay.name })
    .where(eq(sessions.id, existing.id))
    .returning();
  await copyPlanExercisesIntoSession(updated.id, planDay.exercises);
  return { status: "loaded", session: await attachDetails(updated) };
}

/** "Start a session anyway" on a rest day — creates an empty session for today.
 * Named generically ("Session") rather than copying the rest day's name, since
 * the user is explicitly overriding rest — they rename it via inline editing. */
export async function startSessionAnyway(userId: number): Promise<SessionWithDetails> {
  const settings = await getUserSettings(userId);
  const { date } = getTodayInTimezone(settings.timezone);
  const { session } = await ensureSessionRow(userId, date, "Session");
  return attachDetails(session);
}

export async function updateSession(
  userId: number,
  id: number,
  patch: { name?: string; overallRpe?: number | null; notes?: string | null; finishedAt?: Date | null },
): Promise<Session | undefined> {
  const owned = and(eq(sessions.id, id), eq(sessions.userId, userId));
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(sessions).where(owned).limit(1);
    return row;
  }
  const [row] = await db.update(sessions).set(patch).where(owned).returning();
  return row;
}

export async function updateSessionExercise(
  userId: number,
  id: number,
  patch: { name?: string; orderIndex?: number },
): Promise<SessionExercise | undefined> {
  const owned = and(
    eq(sessionExercises.id, id),
    inArray(sessionExercises.sessionId, ownedSessionIds(userId)),
  );
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(sessionExercises).where(owned).limit(1);
    return row;
  }
  const [row] = await db.update(sessionExercises).set(patch).where(owned).returning();
  return row;
}

export async function updateSet(
  userId: number,
  id: number,
  patch: { weight?: number | null; reps?: number | null; rpe?: number | null; completed?: boolean },
): Promise<SetRow | undefined> {
  const owned = and(
    eq(sets.id, id),
    inArray(sets.sessionExerciseId, ownedSessionExerciseIds(userId)),
  );
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(sets).where(owned).limit(1);
    return row;
  }
  const [row] = await db.update(sets).set(patch).where(owned).returning();
  return row;
}

export async function addSessionExercise(
  userId: number,
  sessionId: number,
  name: string,
): Promise<{ exercise: SessionExercise & { sets: SetRow[] }; sessionDate: string } | undefined> {
  const [session] = await db
    .select({ id: sessions.id, date: sessions.date })
    .from(sessions)
    .where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)))
    .limit(1);
  if (!session) return undefined;

  const existing = await db
    .select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, sessionId));
  const orderIndex = existing.length;
  const [row] = await db.insert(sessionExercises).values({ sessionId, name, orderIndex }).returning();
  return { exercise: { ...row, sets: [] }, sessionDate: session.date };
}

export async function deleteSessionExercise(userId: number, id: number): Promise<void> {
  await db
    .delete(sessionExercises)
    .where(and(eq(sessionExercises.id, id), inArray(sessionExercises.sessionId, ownedSessionIds(userId))));
}

export async function addSet(
  userId: number,
  exerciseId: number,
  copyLast: boolean,
): Promise<SetRow | undefined> {
  const [exercise] = await db
    .select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(
      and(eq(sessionExercises.id, exerciseId), inArray(sessionExercises.sessionId, ownedSessionIds(userId))),
    )
    .limit(1);
  if (!exercise) return undefined;

  const existingSets = await db
    .select()
    .from(sets)
    .where(eq(sets.sessionExerciseId, exerciseId))
    .orderBy(asc(sets.setNumber));
  const last = existingSets[existingSets.length - 1];
  const nextNumber = (last?.setNumber ?? 0) + 1;

  const values =
    copyLast && last
      ? {
          sessionExerciseId: exerciseId,
          setNumber: nextNumber,
          weight: last.weight,
          reps: last.reps,
          rpe: last.rpe,
          completed: false,
        }
      : { sessionExerciseId: exerciseId, setNumber: nextNumber, completed: false };

  const [row] = await db.insert(sets).values(values).returning();
  return row;
}

// set_number is a stable, strictly-increasing insertion order per exercise —
// it may have gaps after a delete. The UI displays the set's position in the
// list ("Set 1, 2, 3…"), not this raw number, so no renumbering is needed here.
export async function deleteSet(userId: number, id: number): Promise<void> {
  await db
    .delete(sets)
    .where(and(eq(sets.id, id), inArray(sets.sessionExerciseId, ownedSessionExerciseIds(userId))));
}

/** Discard for a force-created session ("Start a session anyway" or "Load a
 * different day" on a rest day): deletes as long as nothing has been logged, so
 * it can never throw away real work. "Logged" means a completed set — a loaded
 * day carries plan exercises with empty sets, which are safe to discard. The
 * sessions→exercises→sets cascade cleans up the copied plan rows. */
export async function deleteEmptySession(
  userId: number,
  id: number,
): Promise<"deleted" | "not-empty" | "not-found"> {
  const [session] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.id, id), eq(sessions.userId, userId)))
    .limit(1);
  if (!session) return "not-found";

  const [loggedSet] = await db
    .select({ id: sets.id })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .where(and(eq(sessionExercises.sessionId, id), eq(sets.completed, true)))
    .limit(1);
  if (loggedSet) return "not-empty";

  await db.delete(sessions).where(eq(sessions.id, id));
  return "deleted";
}

export type SessionHistoryEntry = {
  id: number;
  date: string;
  name: string;
  finishedAt: Date | null;
  overallRpe: number | null;
  exerciseCount: number;
  completedSetCount: number;
};

/** The user's past sessions, most recent first. Inner-joins session_exercises
 * so abandoned "start a session anyway" sessions with nothing logged (see
 * deleteEmptySession) never show up here even if one slips through. */
export async function getSessionHistory(userId: number, limit = 60): Promise<SessionHistoryEntry[]> {
  const rows = await db
    .select({
      id: sessions.id,
      date: sessions.date,
      name: sessions.name,
      finishedAt: sessions.finishedAt,
      overallRpe: sessions.overallRpe,
      exerciseCount: sql<number>`count(distinct ${sessionExercises.id})::int`,
      completedSetCount: sql<number>`count(${sets.id}) filter (where ${sets.completed})::int`,
    })
    .from(sessions)
    .innerJoin(sessionExercises, eq(sessionExercises.sessionId, sessions.id))
    .leftJoin(sets, eq(sets.sessionExerciseId, sessionExercises.id))
    .where(eq(sessions.userId, userId))
    .groupBy(sessions.id)
    .orderBy(desc(sessions.date))
    .limit(limit);

  return rows;
}

export async function getSessionById(userId: number, id: number): Promise<SessionWithDetails | undefined> {
  const [session] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.id, id), eq(sessions.userId, userId)))
    .limit(1);
  if (!session) return undefined;
  return attachDetails(session);
}

async function getSessionByDate(userId: number, date: string): Promise<SessionWithDetails | undefined> {
  const [session] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), eq(sessions.date, date)))
    .limit(1);
  if (!session) return undefined;
  return attachDetails(session);
}

/** Inserts today's session row, tolerating the first-load race via the unique
 * constraint on (user_id, date) — the loser re-selects the winner's row. */
async function ensureSessionRow(
  userId: number,
  date: string,
  name: string,
): Promise<{ session: Session; created: boolean }> {
  const inserted = await db
    .insert(sessions)
    .values({ userId, date, name })
    .onConflictDoNothing({ target: [sessions.userId, sessions.date] })
    .returning();
  if (inserted[0]) {
    return { session: inserted[0], created: true };
  }
  const [existing] = await db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), eq(sessions.date, date)))
    .limit(1);
  return { session: existing, created: false };
}

async function createSessionFromPlan(
  userId: number,
  date: string,
  planDay: PlanDayWithExercises,
): Promise<SessionWithDetails> {
  const { session, created } = await ensureSessionRow(userId, date, planDay.name);
  if (!created) {
    // Lost the race to a concurrent request — that request already populated it.
    return attachDetails(session);
  }

  await copyPlanExercisesIntoSession(session.id, planDay.exercises);
  return attachDetails(session);
}

async function copyPlanExercisesIntoSession(
  sessionId: number,
  planExercisesToCopy: PlanDayWithExercises["exercises"],
): Promise<void> {
  for (const [index, planExercise] of planExercisesToCopy.entries()) {
    const [sessionExercise] = await db
      .insert(sessionExercises)
      .values({
        sessionId,
        name: planExercise.name,
        orderIndex: index,
        sourcePlanExerciseId: planExercise.id,
      })
      .returning();

    const setRows = Array.from({ length: planExercise.targetSets }, (_, i) => ({
      sessionExerciseId: sessionExercise.id,
      setNumber: i + 1,
      completed: false,
    }));
    if (setRows.length > 0) {
      await db.insert(sets).values(setRows);
    }
  }
}

async function attachDetails(session: Session): Promise<SessionWithDetails> {
  const exercises = await db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.sessionId, session.id))
    .orderBy(asc(sessionExercises.orderIndex));

  const exerciseIds = exercises.map((exercise) => exercise.id);
  const allSets = exerciseIds.length
    ? await db.select().from(sets).where(inArray(sets.sessionExerciseId, exerciseIds)).orderBy(asc(sets.setNumber))
    : [];

  return {
    ...session,
    exercises: exercises.map((exercise) => ({
      ...exercise,
      sets: allSets.filter((set) => set.sessionExerciseId === exercise.id),
    })),
  };
}

export function serializeSession(session: SessionWithDetails) {
  return {
    id: session.id,
    date: session.date,
    name: session.name,
    overall_rpe: session.overallRpe,
    notes: session.notes,
    created_at: session.createdAt.toISOString(),
    finished_at: session.finishedAt ? session.finishedAt.toISOString() : null,
    exercises: session.exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      order_index: exercise.orderIndex,
      source_plan_exercise_id: exercise.sourcePlanExerciseId,
      // What the user did the last time they trained this exercise (by name),
      // filled in by attachPreviousPerformance; null until then / no history.
      previous: null as PreviousPerformance | null,
      sets: exercise.sets.map((set) => ({
        id: set.id,
        set_number: set.setNumber,
        weight: set.weight,
        reps: set.reps,
        rpe: set.rpe,
        completed: set.completed,
      })),
    })),
  };
}

export type PreviousPerformance = {
  date: string;
  sets: { weight: number | null; reps: number | null; rpe: number | null }[];
};

// Exercises are matched across sessions by name alone (no exercise catalog),
// so normalize consistently — case- and whitespace-insensitive.
function normalizeExerciseName(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * For each given exercise name, the completed sets from the MOST RECENT session
 * before `beforeDate` that logged that exercise — the "last time" reference the
 * card shows for progressive overload. Keyed by normalized name; names with no
 * prior completed sets are simply absent. Read-only.
 */
export async function getPreviousPerformance(
  userId: number,
  beforeDate: string,
  names: string[],
): Promise<Map<string, PreviousPerformance>> {
  const normalizedNames = [...new Set(names.map(normalizeExerciseName))].filter(Boolean);
  if (normalizedNames.length === 0) return new Map();

  const rows = await db
    .select({
      name: sessionExercises.name,
      date: sessions.date,
      weight: sets.weight,
      reps: sets.reps,
      rpe: sets.rpe,
      setNumber: sets.setNumber,
    })
    .from(sets)
    .innerJoin(sessionExercises, eq(sessionExercises.id, sets.sessionExerciseId))
    .innerJoin(sessions, eq(sessions.id, sessionExercises.sessionId))
    .where(
      and(
        eq(sessions.userId, userId),
        lt(sessions.date, beforeDate),
        eq(sets.completed, true),
        inArray(sql`lower(trim(${sessionExercises.name}))`, normalizedNames),
      ),
    )
    .orderBy(desc(sessions.date), asc(sets.setNumber));

  // Rows arrive newest-date-first. For each name keep only its first (most
  // recent) date, collecting every completed set from that date.
  const result = new Map<string, PreviousPerformance>();
  for (const row of rows) {
    const key = normalizeExerciseName(row.name);
    const existing = result.get(key);
    if (!existing) {
      result.set(key, { date: row.date, sets: [{ weight: row.weight, reps: row.reps, rpe: row.rpe }] });
    } else if (existing.date === row.date) {
      existing.sets.push({ weight: row.weight, reps: row.reps, rpe: row.rpe });
    }
    // Older dates for an already-seen name are ignored.
  }
  return result;
}

/** Fills the `previous` field on each exercise of a serialized session with its
 * last-time performance. The one call every card-feeding path should make so
 * the progressive-overload reference is present wherever the session renders. */
export async function attachPreviousPerformance(
  userId: number,
  serialized: ReturnType<typeof serializeSession>,
): Promise<ReturnType<typeof serializeSession>> {
  const names = serialized.exercises.map((exercise) => exercise.name);
  const previousByName = await getPreviousPerformance(userId, serialized.date, names);
  return {
    ...serialized,
    exercises: serialized.exercises.map((exercise) => ({
      ...exercise,
      previous: previousByName.get(normalizeExerciseName(exercise.name)) ?? null,
    })),
  };
}
