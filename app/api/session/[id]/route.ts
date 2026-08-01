import { NextRequest, NextResponse } from "next/server";
import { deleteEmptySession, updateSession } from "@/lib/domain/strength/sessions";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isInteger(sessionId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json();
  const patch: Parameters<typeof updateSession>[1] = {};
  if (typeof body.name === "string") patch.name = body.name;
  if (body.overall_rpe !== undefined) {
    patch.overallRpe = body.overall_rpe === null ? null : Number(body.overall_rpe);
  }
  if (body.notes !== undefined) {
    patch.notes = body.notes === null ? null : String(body.notes);
  }
  if (body.finished_at !== undefined) {
    patch.finishedAt = body.finished_at === null ? null : new Date(body.finished_at);
  }

  const row = await updateSession(sessionId, patch);
  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: row.id,
    date: row.date,
    name: row.name,
    overall_rpe: row.overallRpe,
    notes: row.notes,
    created_at: row.createdAt,
    finished_at: row.finishedAt,
  });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isInteger(sessionId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const result = await deleteEmptySession(sessionId);
  if (result === "not-found") {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (result === "not-empty") {
    return NextResponse.json({ error: "session has exercises" }, { status: 409 });
  }
  return new NextResponse(null, { status: 204 });
}
