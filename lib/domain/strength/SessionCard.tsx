import Link from "next/link";
import { StartAnywayButton } from "./StartAnywayButton";
import type { serializeSession } from "./sessions";

export type SerializedSession = ReturnType<typeof serializeSession>;
type SerializedExercise = SerializedSession["exercises"][number];
type SerializedSet = SerializedExercise["sets"][number];

function formatDateLabel(dateStr: string): string {
  // Parse Y/M/D as plain calendar components (not a UTC instant) so the
  // weekday can't drift a day depending on the server's local timezone.
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(date);
}

export function RestState({ planDayName }: { planDayName: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="text-label uppercase text-muted">Today</span>
      <h1 className="font-display text-2xl font-semibold text-chalk">Rest day</h1>
      <p className="text-label text-muted">
        {planDayName === "Rest" ? "No session planned for today." : `${planDayName} is a rest day.`}
      </p>
      <StartAnywayButton />
      <Link href="/plan" className="text-label text-accent-strong">
        Edit your plan
      </Link>
    </main>
  );
}

export function SessionCard({ session }: { session: SerializedSession }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-10 pt-6">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="min-w-0 truncate font-display text-xl font-semibold tracking-tight text-chalk">
          {session.name}
        </h1>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-label uppercase text-muted">{formatDateLabel(session.date)}</span>
          <Link href="/plan" className="text-label text-accent-strong">
            Plan
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        {session.exercises.length === 0 && (
          <p className="text-label text-muted">No exercises yet.</p>
        )}
        {session.exercises.map((exercise) => (
          <ExerciseSection key={exercise.id} exercise={exercise} />
        ))}
      </div>
    </main>
  );
}

function ExerciseSection({ exercise }: { exercise: SerializedExercise }) {
  const currentIndex = exercise.sets.findIndex((set) => !set.completed);

  return (
    <section className="rounded-2xl bg-surface p-4">
      <h2 className="font-display text-base font-medium text-chalk">{exercise.name}</h2>
      <div className="mt-3 flex flex-col gap-1.5">
        {exercise.sets.length === 0 && <p className="text-label text-muted">No sets yet.</p>}
        {exercise.sets.map((set, index) => (
          <SetRow key={set.id} set={set} isCurrent={index === currentIndex} />
        ))}
      </div>
    </section>
  );
}

function SetRow({ set, isCurrent }: { set: SerializedSet; isCurrent: boolean }) {
  const weightLabel = set.weight ?? "—";
  const repsLabel = set.reps ?? "—";
  const rpeLabel = set.rpe ?? "—";

  if (set.completed) {
    return (
      <div className="flex items-center justify-between rounded-lg px-2 py-2 text-logged">
        <span className="font-display text-label tabular-nums">
          Set {set.set_number} · {weightLabel} × {repsLabel} · RPE {rpeLabel}
        </span>
        <span aria-hidden>✓</span>
      </div>
    );
  }

  if (isCurrent) {
    return (
      <div className="flex items-center justify-between rounded-xl bg-surface-raised px-3 py-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-label uppercase text-muted">Set {set.set_number}</span>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-scoreboard font-semibold tabular-nums text-chalk">
              {weightLabel}
            </span>
            <span className="text-label text-muted">lb</span>
            <span className="font-display text-scoreboard font-semibold tabular-nums text-chalk">
              ×{repsLabel}
            </span>
          </div>
          <span className="text-label text-muted">RPE {rpeLabel}</span>
        </div>
        <span aria-hidden className="text-2xl text-muted">
          ○
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between rounded-lg px-2 py-2 text-muted">
      <span className="font-display text-label tabular-nums">
        Set {set.set_number} · {weightLabel} × {repsLabel} · RPE {rpeLabel}
      </span>
      <span aria-hidden>○</span>
    </div>
  );
}
