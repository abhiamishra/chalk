import { NextRequest, NextResponse } from "next/server";
import { updatePlanDay } from "@/lib/domain/strength/planExercises";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dayId = Number(id);
  if (!Number.isInteger(dayId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  const patch: { name?: string; isRest?: boolean } = {};
  if (typeof body.name === "string") patch.name = body.name;
  if (typeof body.is_rest === "boolean") patch.isRest = body.is_rest;

  const row = await updatePlanDay(dayId, patch);
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ id: row.id, weekday: row.weekday, name: row.name, is_rest: row.isRest });
}
