import { hash } from "bcryptjs";
import { and, eq, ne, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/core/currentUser";
import { db } from "@/lib/core/db";
import { users } from "@/lib/core/schema";

async function adminCount(excludingUserId?: number): Promise<number> {
  const where = excludingUserId
    ? and(eq(users.isAdmin, true), ne(users.id, excludingUserId))
    : eq(users.isAdmin, true);
  const [row] = await db.select({ count: sql<number>`count(*)::int` }).from(users).where(where);
  return row.count;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!currentUser.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const patch: { passwordHash?: string; isAdmin?: boolean } = {};

  if (body.password !== undefined) {
    if (typeof body.password !== "string" || body.password.length < 8) {
      return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
    }
    patch.passwordHash = await hash(body.password, 10);
  }
  if (body.is_admin !== undefined) {
    if (typeof body.is_admin !== "boolean") {
      return NextResponse.json({ error: "is_admin must be a boolean" }, { status: 400 });
    }
    if (body.is_admin === false && (await adminCount(targetId)) === 0) {
      return NextResponse.json(
        { error: "Can't remove admin from the last remaining admin" },
        { status: 409 },
      );
    }
    patch.isAdmin = body.is_admin;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  const [row] = await db
    .update(users)
    .set(patch)
    .where(eq(users.id, targetId))
    .returning({ id: users.id, username: users.username, isAdmin: users.isAdmin, createdAt: users.createdAt });

  if (!row) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: row.id,
    username: row.username,
    is_admin: row.isAdmin,
    created_at: row.createdAt.toISOString(),
  });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!currentUser.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const { id } = await params;
  const targetId = Number(id);
  if (!Number.isInteger(targetId)) {
    return NextResponse.json({ error: "invalid id" }, { status: 400 });
  }

  if (targetId === currentUser.id) {
    return NextResponse.json({ error: "You can't delete your own account" }, { status: 409 });
  }

  const [target] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, targetId)).limit(1);
  if (!target) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  if (target.isAdmin && (await adminCount(targetId)) === 0) {
    return NextResponse.json({ error: "Can't delete the last remaining admin" }, { status: 409 });
  }

  await db.delete(users).where(eq(users.id, targetId));
  return new NextResponse(null, { status: 204 });
}
