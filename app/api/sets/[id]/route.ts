import { NextRequest, NextResponse } from "next/server";
import { deleteSet, updateSet } from "@/lib/domain/strength/sessions";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const setId = Number(id);
  if (!Number.isInteger(setId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  const patch: Parameters<typeof updateSet>[1] = {};
  if (body.weight !== undefined) patch.weight = body.weight === null ? null : Number(body.weight);
  if (body.reps !== undefined) patch.reps = body.reps === null ? null : Number(body.reps);
  if (body.rpe !== undefined) patch.rpe = body.rpe === null ? null : Number(body.rpe);
  if (typeof body.completed === "boolean") patch.completed = body.completed;

  const row = await updateSet(setId, patch);
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: row.id,
    set_number: row.setNumber,
    weight: row.weight,
    reps: row.reps,
    rpe: row.rpe,
    completed: row.completed,
  });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const setId = Number(id);
  if (!Number.isInteger(setId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }
  await deleteSet(setId);
  return new NextResponse(null, { status: 204 });
}
