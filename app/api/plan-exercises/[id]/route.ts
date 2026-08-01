import { NextRequest, NextResponse } from "next/server";
import { deletePlanExercise, updatePlanExercise, type PlanExercisePatch } from "@/lib/domain/strength/planExercises";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  const patch: PlanExercisePatch = {};
  if (typeof body.name === "string") patch.name = body.name;
  if (body.target_sets !== undefined) patch.targetSets = Number(body.target_sets);
  if (body.target_reps !== undefined) patch.targetReps = Number(body.target_reps);
  if (body.target_weight !== undefined) {
    patch.targetWeight = body.target_weight === null ? null : Number(body.target_weight);
  }
  if (body.order_index !== undefined) patch.orderIndex = Number(body.order_index);

  const row = await updatePlanExercise(exerciseId, patch);
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: row.id,
    name: row.name,
    order_index: row.orderIndex,
    target_sets: row.targetSets,
    target_reps: row.targetReps,
    target_weight: row.targetWeight,
  });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  await deletePlanExercise(exerciseId);
  return new NextResponse(null, { status: 204 });
}
