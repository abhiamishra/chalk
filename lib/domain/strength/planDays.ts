import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "../../core/db";
import { planDays, planExercises, type PlanDay, type PlanExercise } from "./schema";
import { type SeedDay } from "./seedPlans";

/** Guarantees all 7 weekdays exist for this user so "today" always resolves. */
export async function ensurePlanDaysSeeded(userId: number): Promise<void> {
  for (let weekday = 0; weekday < 7; weekday++) {
    await db
      .insert(planDays)
      .values({ userId, weekday, name: "Rest", isRest: true })
      .onConflictDoNothing({ target: [planDays.userId, planDays.weekday] });
  }
}

export type PlanDayWithExercises = PlanDay & { exercises: PlanExercise[] };

/** The user's full weekly plan, ordered Sunday (0) through Saturday (6). */
export async function getWeeklyPlan(userId: number): Promise<PlanDayWithExercises[]> {
  await ensurePlanDaysSeeded(userId);
  const days = await db
    .select()
    .from(planDays)
    .where(eq(planDays.userId, userId))
    .orderBy(asc(planDays.weekday));
  const dayIds = days.map((day) => day.id);
  const exercises = dayIds.length
    ? await db
        .select()
        .from(planExercises)
        .where(inArray(planExercises.planDayId, dayIds))
        .orderBy(asc(planExercises.orderIndex))
    : [];
  return days.map((day) => ({
    ...day,
    exercises: exercises.filter((exercise) => exercise.planDayId === day.id),
  }));
}

export async function getPlanDayByWeekday(
  userId: number,
  weekday: number,
): Promise<PlanDayWithExercises | undefined> {
  await ensurePlanDaysSeeded(userId);
  const [day] = await db
    .select()
    .from(planDays)
    .where(and(eq(planDays.userId, userId), eq(planDays.weekday, weekday)))
    .limit(1);
  if (!day) return undefined;
  const exercises = await db
    .select()
    .from(planExercises)
    .where(eq(planExercises.planDayId, day.id))
    .orderBy(asc(planExercises.orderIndex));
  return { ...day, exercises };
}

/** Overwrites the user's entire weekly plan with a preset — used by the setup
 * wizard's "Start from a preset" path. The user can then edit freely; this
 * never runs automatically. */
export async function applyPreset(userId: number, preset: SeedDay[]): Promise<void> {
  await ensurePlanDaysSeeded(userId);
  for (const seedDay of preset) {
    const [day] = await db
      .select()
      .from(planDays)
      .where(and(eq(planDays.userId, userId), eq(planDays.weekday, seedDay.weekday)))
      .limit(1);
    if (!day) continue;

    await db.update(planDays).set({ name: seedDay.name, isRest: seedDay.isRest }).where(eq(planDays.id, day.id));
    await db.delete(planExercises).where(eq(planExercises.planDayId, day.id));
    for (const [index, exercise] of seedDay.exercises.entries()) {
      await db.insert(planExercises).values({
        planDayId: day.id,
        name: exercise.name,
        orderIndex: index,
        targetSets: exercise.targetSets,
        targetReps: exercise.targetReps,
        targetWeight: exercise.targetWeight ?? null,
      });
    }
  }
}
