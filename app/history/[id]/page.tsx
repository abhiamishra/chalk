import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { formatDateLabel } from "@/lib/domain/strength/format";
import { getSessionById, serializeSession } from "@/lib/domain/strength/sessions";

export default async function HistoryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");

  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isInteger(sessionId)) notFound();

  const session = await getSessionById(userId, sessionId);
  if (!session) notFound();

  const data = serializeSession(session);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex items-baseline justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="text-label uppercase text-muted">{formatDateLabel(data.date)}</span>
          <h1 className="truncate font-display text-xl font-semibold tracking-tight text-chalk">
            {data.name}
          </h1>
        </div>
        <Link href="/history" className="shrink-0 text-label text-accent-strong">
          Back to history
        </Link>
      </header>

      <div className="flex flex-col gap-3">
        {data.exercises.length === 0 && <p className="text-label text-muted">No exercises logged.</p>}
        {data.exercises.map((exercise) => (
          <section key={exercise.id} className="rounded-2xl bg-surface p-4">
            <h2 className="font-display text-base font-medium text-chalk">{exercise.name}</h2>
            <div className="mt-3 flex flex-col gap-1.5">
              {exercise.sets.length === 0 && <p className="text-label text-muted">No sets logged.</p>}
              {exercise.sets.map((set, index) => (
                <div key={set.id} className="flex items-center gap-2 rounded-lg px-3 py-2">
                  <span
                    className={`w-8 shrink-0 text-label uppercase ${set.completed ? "text-logged" : "text-muted"}`}
                  >
                    #{index + 1}
                  </span>
                  <span className="font-display tabular-nums text-chalk">{set.weight ?? "—"}</span>
                  <span className="text-label text-muted">lb</span>
                  <span className="text-muted">×</span>
                  <span className="font-display tabular-nums text-chalk">{set.reps ?? "—"}</span>
                  {set.rpe !== null && (
                    <span className="ml-auto text-label text-muted">RPE {set.rpe}</span>
                  )}
                  {set.completed && (
                    <span aria-label="Completed" className="text-logged">
                      ✓
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {(data.overall_rpe !== null || data.notes) && (
        <section className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
          {data.overall_rpe !== null && (
            <div className="flex items-center justify-between">
              <span className="text-label uppercase text-muted">Session effort</span>
              <span className="font-display tabular-nums text-chalk">{data.overall_rpe}</span>
            </div>
          )}
          {data.notes && <p className="text-label text-chalk">{data.notes}</p>}
        </section>
      )}
    </main>
  );
}
