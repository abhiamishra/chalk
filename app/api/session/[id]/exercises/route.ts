import { NextRequest, NextResponse } from "next/server";
import { addSessionExercise } from "@/lib/domain/strength/sessions";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isInteger(sessionId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  if (typeof body.name !== "string" || !body.name.trim()) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const row = await addSessionExercise(sessionId, body.name.trim());
  return NextResponse.json(
    {
      id: row.id,
      name: row.name,
      order_index: row.orderIndex,
      source_plan_exercise_id: row.sourcePlanExerciseId,
      sets: row.sets,
    },
    { status: 201 },
  );
}
