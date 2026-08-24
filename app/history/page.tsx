import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { formatDateLabel } from "@/lib/domain/strength/format";
import { getSessionHistory } from "@/lib/domain/strength/sessions";

export default async function HistoryPage() {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");

  const entries = await getSessionHistory(userId);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-xl font-semibold tracking-tight">History</h1>
        <Link href="/" className="text-label text-accent-strong">
          Back to today
        </Link>
      </header>

      {entries.length === 0 ? (
        <p className="text-label text-muted">No workouts logged yet.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {entries.map((entry) => (
            <Link
              key={entry.id}
              href={`/history/${entry.id}`}
              className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-4"
            >
              <div className="flex min-w-0 flex-col">
                <span className="text-label uppercase text-muted">{formatDateLabel(entry.date)}</span>
                <span className="truncate font-display text-lg font-medium text-chalk">{entry.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="text-label text-muted">
                  {entry.exerciseCount} exercise{entry.exerciseCount === 1 ? "" : "s"} ·{" "}
                  {entry.completedSetCount} set{entry.completedSetCount === 1 ? "" : "s"}
                </span>
                {entry.finishedAt && (
                  <span aria-label="Finished" className="text-logged">
                    ✓
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
