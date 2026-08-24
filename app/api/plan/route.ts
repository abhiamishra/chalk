import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { getWeeklyPlan } from "@/lib/domain/strength/planDays";

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const days = await getWeeklyPlan(userId);
  return NextResponse.json({
    days: days.map((day) => ({
      id: day.id,
      weekday: day.weekday,
      name: day.name,
      is_rest: day.isRest,
      exercises: day.exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        order_index: exercise.orderIndex,
        target_sets: exercise.targetSets,
        target_reps: exercise.targetReps,
        target_weight: exercise.targetWeight,
      })),
    })),
  });
}
