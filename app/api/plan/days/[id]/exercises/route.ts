import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { addPlanExercise } from "@/lib/domain/strength/planExercises";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const planDayId = Number(id);
  if (!Number.isInteger(planDayId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  if (typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  const targetSets = Number(body.target_sets);
  const targetReps = Number(body.target_reps);
  if (!Number.isInteger(targetSets) || !Number.isInteger(targetReps)) {
    return NextResponse.json(
      { error: "target_sets and target_reps are required integers" },
      { status: 400 },
    );
  }
  const targetWeight =
    body.target_weight === undefined || body.target_weight === null
      ? null
      : Number(body.target_weight);

  const row = await addPlanExercise(userId, planDayId, {
    name: body.name.trim(),
    targetSets,
    targetReps,
    targetWeight,
  });
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  return NextResponse.json(
    {
      id: row.id,
      name: row.name,
      order_index: row.orderIndex,
      target_sets: row.targetSets,
      target_reps: row.targetReps,
      target_weight: row.targetWeight,
    },
    { status: 201 },
  );
}
