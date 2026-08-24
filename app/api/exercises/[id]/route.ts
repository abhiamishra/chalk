import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { deleteSessionExercise, updateSessionExercise } from "@/lib/domain/strength/sessions";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  const patch: { name?: string; orderIndex?: number } = {};
  if (typeof body.name === "string") patch.name = body.name;
  if (body.order_index !== undefined) patch.orderIndex = Number(body.order_index);

  const row = await updateSessionExercise(userId, exerciseId, patch);
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: row.id,
    name: row.name,
    order_index: row.orderIndex,
    source_plan_exercise_id: row.sourcePlanExerciseId,
  });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  await deleteSessionExercise(userId, exerciseId);
  return new NextResponse(null, { status: 204 });
}
