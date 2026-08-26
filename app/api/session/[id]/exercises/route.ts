import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { addSessionExercise, getPreviousPerformance } from "@/lib/domain/strength/sessions";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isInteger(sessionId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  if (typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const added = await addSessionExercise(userId, sessionId, body.name.trim());
  if (!added) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const { exercise, sessionDate } = added;

  // Surface this exercise's history immediately, matching what the card renders
  // for plan-sourced exercises on load.
  const previousByName = await getPreviousPerformance(userId, sessionDate, [exercise.name]);
  const previous = previousByName.get(exercise.name.trim().toLowerCase()) ?? null;

  return NextResponse.json(
    {
      id: exercise.id,
      name: exercise.name,
      order_index: exercise.orderIndex,
      source_plan_exercise_id: exercise.sourcePlanExerciseId,
      previous,
      sets: exercise.sets,
    },
    { status: 201 },
  );
}
