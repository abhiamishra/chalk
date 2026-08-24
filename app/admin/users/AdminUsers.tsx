"use client";

import { useState } from "react";

export type AdminUserData = {
  id: number;
  username: string;
  is_admin: boolean;
  created_at: string;
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function AdminUsers({
  initialUsers,
  currentUserId,
}: {
  initialUsers: AdminUserData[];
  currentUserId: number;
}) {
  const [users, setUsers] = useState<AdminUserData[]>(initialUsers);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [resetTargetId, setResetTargetId] = useState<number | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [rowError, setRowError] = useState<Record<number, string>>({});

  async function handleAddUser(event: React.FormEvent) {
    event.preventDefault();
    setAddError(null);
    setAdding(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newUsername, password: newPassword, is_admin: newIsAdmin }),
      });
      const data = await response.json();
      if (!response.ok) {
        setAddError(data?.error ?? "Could not add user");
        return;
      }
      setUsers((prev) => [...prev, data].sort((a, b) => a.username.localeCompare(b.username)));
      setNewUsername("");
      setNewPassword("");
      setNewIsAdmin(false);
    } catch {
      setAddError("Could not reach the server");
    } finally {
      setAdding(false);
    }
  }

  async function handleToggleAdmin(user: AdminUserData) {
    setRowError((prev) => ({ ...prev, [user.id]: "" }));
    const response = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_admin: !user.is_admin }),
    });
    const data = await response.json();
    if (!response.ok) {
      setRowError((prev) => ({ ...prev, [user.id]: data?.error ?? "Could not update user" }));
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, is_admin: data.is_admin } : u)));
  }

  async function handleResetPassword(userId: number) {
    setRowError((prev) => ({ ...prev, [userId]: "" }));
    if (resetPassword.length < 8) {
      setRowError((prev) => ({ ...prev, [userId]: "Password must be at least 8 characters" }));
      return;
    }
    const response = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: resetPassword }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setRowError((prev) => ({ ...prev, [userId]: data?.error ?? "Could not reset password" }));
      return;
    }
    setResetTargetId(null);
    setResetPassword("");
  }

  async function handleDelete(user: AdminUserData) {
    if (!confirm(`Delete "${user.username}"? This removes their plan and training log permanently.`)) {
      return;
    }
    setRowError((prev) => ({ ...prev, [user.id]: "" }));
    const response = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setRowError((prev) => ({ ...prev, [user.id]: data?.error ?? "Could not delete user" }));
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== user.id));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        {users.map((user) => (
          <div key={user.id} className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-display text-base font-medium text-chalk">{user.username}</span>
                {user.is_admin && (
                  <span className="shrink-0 rounded-full bg-accent/20 px-2 py-0.5 text-label text-accent-strong">
                    Admin
                  </span>
                )}
              </div>
              <span className="shrink-0 text-label text-muted">{formatDate(user.created_at)}</span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleToggleAdmin(user)}
                className="text-label text-accent-strong"
              >
                {user.is_admin ? "Remove admin" : "Make admin"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetTargetId(resetTargetId === user.id ? null : user.id);
                  setResetPassword("");
                }}
                className="text-label text-accent-strong"
              >
                Reset password
              </button>
              {user.id !== currentUserId && (
                <button
                  type="button"
                  onClick={() => handleDelete(user)}
                  className="text-label text-danger"
                >
                  Delete
                </button>
              )}
            </div>

            {resetTargetId === user.id && (
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                  placeholder="New password"
                  autoComplete="new-password"
                  className="min-w-0 flex-1 rounded-lg bg-bg px-3 py-2 text-base text-chalk outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
                <button
                  type="button"
                  onClick={() => handleResetPassword(user.id)}
                  className="shrink-0 rounded-lg bg-accent px-3 py-2 text-label font-medium text-chalk"
                >
                  Save
                </button>
              </div>
            )}

            {rowError[user.id] && <p className="text-label text-danger">{rowError[user.id]}</p>}
          </div>
        ))}
      </div>

      <form onSubmit={handleAddUser} className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
        <span className="text-label uppercase text-muted">Add a user</span>
        <input
          type="text"
          value={newUsername}
          onChange={(event) => setNewUsername(event.target.value)}
          placeholder="Username"
          autoCapitalize="none"
          autoCorrect="off"
          required
          className="rounded-lg bg-bg px-3 py-3 text-base text-chalk outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <input
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          placeholder="Password"
          autoComplete="new-password"
          required
          className="rounded-lg bg-bg px-3 py-3 text-base text-chalk outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <label className="flex items-center gap-2 text-label text-muted">
          <input
            type="checkbox"
            checked={newIsAdmin}
            onChange={(event) => setNewIsAdmin(event.target.checked)}
          />
          Grant admin
        </label>
        {addError && <p className="text-label text-danger">{addError}</p>}
        <button
          type="submit"
          disabled={adding}
          className="rounded-lg bg-accent px-4 py-3 font-display text-base font-medium text-chalk disabled:opacity-60"
        >
          {adding ? "Adding…" : "Add user"}
        </button>
      </form>
    </div>
  );
}
