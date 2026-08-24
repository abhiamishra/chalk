import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./auth";
import { db } from "./db";
import { users } from "./schema";

/** The logged-in user's id, from the signed session cookie. Null when the
 * request is unauthenticated (the proxy normally prevents that, but every
 * route handler still checks so ownership is never assumed). */
export async function getCurrentUserId(): Promise<number | null> {
  const secret = process.env.APP_TOKEN;
  if (!secret) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token, secret);
}

export type CurrentUser = { id: number; username: string; isAdmin: boolean };

/** The logged-in user's identity, including admin status — used to gate
 * /admin/users and its API. A DB lookup rather than something encoded in the
 * cookie, so revoking admin takes effect immediately. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const [user] = await db
    .select({ id: users.id, username: users.username, isAdmin: users.isAdmin })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return user ?? null;
}
