import { and, eq, inArray } from "drizzle-orm";
import { db } from "../../core/db";
import { planDays, planExercises, type PlanDay, type PlanExercise } from "./schema";

/** Subquery of plan-day ids owned by this user — scopes every mutation so one
 * user can never touch another's plan, even with a guessed id. */
function ownedPlanDayIds(userId: number) {
  return db.select({ id: planDays.id }).from(planDays).where(eq(planDays.userId, userId));
}

export async function updatePlanDay(
  userId: number,
  id: number,
  patch: { name?: string; isRest?: boolean },
): Promise<PlanDay | undefined> {
  const owned = and(eq(planDays.id, id), eq(planDays.userId, userId));
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(planDays).where(owned).limit(1);
    return row;
  }
  const [row] = await db.update(planDays).set(patch).where(owned).returning();
  return row;
}

export async function addPlanExercise(
  userId: number,
  planDayId: number,
  input: { name: string; targetSets: number; targetReps: number; targetWeight?: number | null },
): Promise<PlanExercise | undefined> {
  const [day] = await db
    .select({ id: planDays.id })
    .from(planDays)
    .where(and(eq(planDays.id, planDayId), eq(planDays.userId, userId)))
    .limit(1);
  if (!day) return undefined;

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
  userId: number,
  id: number,
  patch: PlanExercisePatch,
): Promise<PlanExercise | undefined> {
  const owned = and(eq(planExercises.id, id), inArray(planExercises.planDayId, ownedPlanDayIds(userId)));
  if (Object.keys(patch).length === 0) {
    const [row] = await db.select().from(planExercises).where(owned).limit(1);
    return row;
  }
  const [row] = await db.update(planExercises).set(patch).where(owned).returning();
  return row;
}

export async function deletePlanExercise(userId: number, id: number): Promise<void> {
  await db
    .delete(planExercises)
    .where(and(eq(planExercises.id, id), inArray(planExercises.planDayId, ownedPlanDayIds(userId))));
}
