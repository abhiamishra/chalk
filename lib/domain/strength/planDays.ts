import { asc, eq } from "drizzle-orm";
import { db } from "../../core/db";
import { planDays, planExercises, type PlanDay, type PlanExercise } from "./schema";
import { type SeedDay } from "./seedPlans";

/** Guarantees all 7 weekdays exist so "today" always resolves to a plan day. */
export async function ensurePlanDaysSeeded(): Promise<void> {
  for (let weekday = 0; weekday < 7; weekday++) {
    await db
      .insert(planDays)
      .values({ weekday, name: "Rest", isRest: true })
      .onConflictDoNothing({ target: planDays.weekday });
  }
}

export type PlanDayWithExercises = PlanDay & { exercises: PlanExercise[] };

/** The full weekly plan, ordered Sunday (0) through Saturday (6). */
export async function getWeeklyPlan(): Promise<PlanDayWithExercises[]> {
  await ensurePlanDaysSeeded();
  const days = await db.select().from(planDays).orderBy(asc(planDays.weekday));
  const exercises = await db.select().from(planExercises).orderBy(asc(planExercises.orderIndex));
  return days.map((day) => ({
    ...day,
    exercises: exercises.filter((exercise) => exercise.planDayId === day.id),
  }));
}

export async function getPlanDayByWeekday(weekday: number): Promise<PlanDayWithExercises | undefined> {
  await ensurePlanDaysSeeded();
  const [day] = await db.select().from(planDays).where(eq(planDays.weekday, weekday)).limit(1);
  if (!day) return undefined;
  const exercises = await db
    .select()
    .from(planExercises)
    .where(eq(planExercises.planDayId, day.id))
    .orderBy(asc(planExercises.orderIndex));
  return { ...day, exercises };
}

/** Overwrites the entire weekly plan with a preset — used by the setup wizard's
 * "Start from a preset" path. The user can then edit freely; this never runs
 * automatically. */
export async function applyPreset(preset: SeedDay[]): Promise<void> {
  await ensurePlanDaysSeeded();
  for (const seedDay of preset) {
    const [day] = await db
      .select()
      .from(planDays)
      .where(eq(planDays.weekday, seedDay.weekday))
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
