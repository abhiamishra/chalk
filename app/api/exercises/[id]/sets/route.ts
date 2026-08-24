import { NextRequest, NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { addSet } from "@/lib/domain/strength/sessions";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const exerciseId = Number(id);
  if (!Number.isInteger(exerciseId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const copyLast = body.copyLast === true;

  const row = await addSet(userId, exerciseId, copyLast);
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json(
    {
      id: row.id,
      set_number: row.setNumber,
      weight: row.weight,
      reps: row.reps,
      rpe: row.rpe,
      completed: row.completed,
    },
    { status: 201 },
  );
}
