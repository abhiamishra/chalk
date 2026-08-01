import { eq } from "drizzle-orm";
import { db } from "../../core/db";
import { planDays, planExercises, type PlanDay, type PlanExercise } from "./schema";

export async function updatePlanDay(
  id: number,
  patch: { name?: string; isRest?: boolean },
): Promise<PlanDay | undefined> {
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(planDays).where(eq(planDays.id, id)).limit(1);
    return row;
  }
  const [row] = await db.update(planDays).set(patch).where(eq(planDays.id, id)).returning();
  return row;
}

export async function addPlanExercise(
  planDayId: number,
  input: { name: string; targetSets: number; targetReps: number; targetWeight?: number | null },
): Promise<PlanExercise> {
  const existing = await db
    .select({ id: planExercises.id })
    .from(planExercises)
    .where(eq(planExercises.planDayId, planDayId));
  const orderIndex = existing.length;
  const [row] = await db
    .insert(planExercises)
    .values({
      planDayId,
      name: input.name,
      orderIndex,
      targetSets: input.targetSets,
      targetReps: input.targetReps,
      targetWeight: input.targetWeight ?? null,
    })
    .returning();
  return row;
}

export type PlanExercisePatch = {
  name?: string;
  targetSets?: number;
  targetReps?: number;
  targetWeight?: number | null;
  orderIndex?: number;
};

export async function updatePlanExercise(
  id: number,
  patch: PlanExercisePatch,
): Promise<PlanExercise | undefined> {
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(planExercises).where(eq(planExercises.id, id)).limit(1);
    return row;
  }
  const [row] = await db.update(planExercises).set(patch).where(eq(planExercises.id, id)).returning();
  return row;
}

export async function deletePlanExercise(id: number): Promise<void> {
  await db.delete(planExercises).where(eq(planExercises.id, id));
}
