import { asc } from "drizzle-orm";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/core/currentUser";
import { db } from "@/lib/core/db";
import { users } from "@/lib/core/schema";
import { AdminUsers, type AdminUserData } from "./AdminUsers";

export default async function AdminUsersPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect("/login");
  if (!currentUser.isAdmin) redirect("/");

  const rows = await db
    .select({ id: users.id, username: users.username, isAdmin: users.isAdmin, createdAt: users.createdAt })
    .from(users)
    .orderBy(asc(users.username));

  const initialUsers: AdminUserData[] = rows.map((row) => ({
    id: row.id,
    username: row.username,
    is_admin: row.isAdmin,
    created_at: row.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-xl font-semibold tracking-tight">Users</h1>
        <Link href="/plan" className="text-label text-accent-strong">
          Back to plan
        </Link>
      </header>
      <p className="text-label text-muted">
        Add the people who should have their own training log. They log in at{" "}
        <span className="text-chalk">/login</span> with the username and password you set here.
      </p>
      <AdminUsers initialUsers={initialUsers} currentUserId={currentUser.id} />
    </main>
  );
}
