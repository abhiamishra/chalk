"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function StartAnywayButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  return (
    <button
      type="button"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        await fetch("/api/session/today", { method: "POST" });
        router.refresh();
      }}
      className="rounded-xl bg-accent px-4 py-3 font-medium text-chalk disabled:opacity-50"
    >
      {loading ? "Starting…" : "Start a session anyway"}
    </button>
  );
}
