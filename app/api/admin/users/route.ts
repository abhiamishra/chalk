import { hash } from "bcryptjs";
import { asc } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/core/currentUser";
import { db } from "@/lib/core/db";
import { users } from "@/lib/core/schema";

const USERNAME_PATTERN = /^[a-z0-9_-]{2,32}$/;

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!currentUser.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const rows = await db
    .select({ id: users.id, username: users.username, isAdmin: users.isAdmin, createdAt: users.createdAt })
    .from(users)
    .orderBy(asc(users.username));

  return NextResponse.json({
    users: rows.map((row) => ({
      id: row.id,
      username: row.username,
      is_admin: row.isAdmin,
      created_at: row.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!currentUser.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const body = await request.json().catch(() => null);
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const isAdmin = body?.is_admin === true;

  if (!USERNAME_PATTERN.test(username)) {
    return NextResponse.json(
      { error: "Username must be 2-32 characters: a-z, 0-9, -, _" },
      { status: 400 },
    );
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }

  const passwordHash = await hash(password, 10);
  const [row] = await db
    .insert(users)
    .values({ username, passwordHash, isAdmin })
    .onConflictDoNothing({ target: users.username })
    .returning({ id: users.id, username: users.username, isAdmin: users.isAdmin, createdAt: users.createdAt });

  if (!row) {
    return NextResponse.json({ error: "That username is already taken" }, { status: 409 });
  }

  return NextResponse.json(
    {
      id: row.id,
      username: row.username,
      is_admin: row.isAdmin,
      created_at: row.createdAt.toISOString(),
    },
    { status: 201 },
  );
}
