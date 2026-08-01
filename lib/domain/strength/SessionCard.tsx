"use client";

import Link from "next/link";
import { useRef, useState } from "react";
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

type AutosaveStatus = "idle" | "saving" | "saved";

/** Debounces PATCH calls per field-key (~500ms) and reports a shared status
 * for the subtle "saved" indicator — see CLAUDE.md §6 Autosave. */
function useAutosave() {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function schedule(key: string, save: () => Promise<void>, delay = 500) {
    const existingTimer = timers.current.get(key);
    if (existingTimer) clearTimeout(existingTimer);
    if (idleTimer.current) clearTimeout(idleTimer.current);
    setStatus("saving");

    const timeout = setTimeout(async () => {
      timers.current.delete(key);
      await save();
      setStatus("saved");
      idleTimer.current = setTimeout(() => setStatus("idle"), 1500);
    }, delay);
    timers.current.set(key, timeout);
  }

  return { schedule, status };
}

function AutosaveIndicator({ status }: { status: AutosaveStatus }) {
  if (status === "idle") return null;
  return (
    <span className="text-label text-muted" aria-live="polite">
      {status === "saving" ? "Saving…" : "Saved"}
    </span>
  );
}

async function patchJson(url: string, body: unknown) {
  await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function SessionCard({ session: initialSession }: { session: SerializedSession }) {
  const [session, setSession] = useState(initialSession);
  const { schedule, status } = useAutosave();

  function patchSessionName(name: string) {
    setSession((prev) => ({ ...prev, name }));
    schedule("session-name", () => patchJson(`/api/session/${session.id}`, { name }));
  }

  function patchExercise(exerciseId: number, patch: Partial<Pick<SerializedExercise, "name">>) {
    setSession((prev) => ({
      ...prev,
      exercises: prev.exercises.map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, ...patch } : exercise,
      ),
    }));
    schedule(`exercise-${exerciseId}`, () => patchJson(`/api/exercises/${exerciseId}`, patch));
  }

  function patchSet(
    exerciseId: number,
    setId: number,
    patch: Partial<Pick<SerializedSet, "weight" | "reps" | "rpe" | "completed">>,
    delay = 500,
  ) {
    setSession((prev) => ({
      ...prev,
      exercises: prev.exercises.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
            }
          : exercise,
      ),
    }));
    schedule(`set-${setId}-${Object.keys(patch).join(",")}`, () => patchJson(`/api/sets/${setId}`, patch), delay);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-10 pt-6">
      <header className="flex items-baseline justify-between gap-3">
        <input
          className="min-w-0 flex-1 rounded-lg bg-transparent font-display text-xl font-semibold tracking-tight text-chalk outline-none focus-visible:bg-surface"
          value={session.name}
          onChange={(e) => patchSessionName(e.target.value)}
          aria-label="Session name"
          name="session-title"
          autoComplete="off"
        />
        <div className="flex shrink-0 items-center gap-3">
          <AutosaveIndicator status={status} />
          <span className="text-label uppercase text-muted">{formatDateLabel(session.date)}</span>
          <Link href="/plan" className="text-label text-accent-strong">
            Plan
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        {session.exercises.length === 0 && <p className="text-label text-muted">No exercises yet.</p>}
        {session.exercises.map((exercise) => (
          <ExerciseSection
            key={exercise.id}
            exercise={exercise}
            onPatchExercise={(patch) => patchExercise(exercise.id, patch)}
            onPatchSet={(setId, patch, delay) => patchSet(exercise.id, setId, patch, delay)}
          />
        ))}
      </div>
    </main>
  );
}

function ExerciseSection({
  exercise,
  onPatchExercise,
  onPatchSet,
}: {
  exercise: SerializedExercise;
  onPatchExercise: (patch: Partial<Pick<SerializedExercise, "name">>) => void;
  onPatchSet: (
    setId: number,
    patch: Partial<Pick<SerializedSet, "weight" | "reps" | "rpe" | "completed">>,
    delay?: number,
  ) => void;
}) {
  const currentIndex = exercise.sets.findIndex((set) => !set.completed);

  return (
    <section className="rounded-2xl bg-surface p-4">
      <input
        className="w-full min-w-0 rounded-lg bg-transparent font-display text-base font-medium text-chalk outline-none focus-visible:bg-surface-raised"
        value={exercise.name}
        onChange={(e) => onPatchExercise({ name: e.target.value })}
        aria-label="Exercise name"
        name={`exercise-title-${exercise.id}`}
        autoComplete="off"
      />
      <div className="mt-3 flex flex-col gap-1.5">
        {exercise.sets.length === 0 && <p className="text-label text-muted">No sets yet.</p>}
        {exercise.sets.map((set, index) => (
          <SetRow
            key={set.id}
            set={set}
            isCurrent={index === currentIndex}
            onPatch={(patch, delay) => onPatchSet(set.id, patch, delay)}
          />
        ))}
      </div>
    </section>
  );
}

function SetRow({
  set,
  isCurrent,
  onPatch,
}: {
  set: SerializedSet;
  isCurrent: boolean;
  onPatch: (
    patch: Partial<Pick<SerializedSet, "weight" | "reps" | "rpe" | "completed">>,
    delay?: number,
  ) => void;
}) {
  const rpeLabel = set.rpe ?? "—";

  return (
    <div
      className={`flex items-center gap-3 rounded-lg px-3 ${
        isCurrent ? "bg-surface-raised py-3" : "py-2"
      }`}
    >
      <span className={`w-10 shrink-0 text-label uppercase ${set.completed ? "text-logged" : "text-muted"}`}>
        #{set.set_number}
      </span>

      <div className="flex flex-1 items-center gap-2">
        <EditableNumber
          value={set.weight}
          onCommit={(weight) => onPatch({ weight })}
          size={isCurrent ? "lg" : "sm"}
          ariaLabel="Weight"
        />
        <span className="text-label text-muted">lb</span>
        <span className="text-muted">×</span>
        <EditableNumber
          value={set.reps}
          onCommit={(reps) => onPatch({ reps })}
          size={isCurrent ? "lg" : "sm"}
          ariaLabel="Reps"
        />
        <span className="text-label text-muted">RPE {rpeLabel}</span>
      </div>

      <button
        type="button"
        onClick={() => onPatch({ completed: !set.completed }, 0)}
        aria-label={set.completed ? "Mark set not done" : "Mark set done"}
        aria-pressed={set.completed}
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg transition-colors ${
          set.completed
            ? "bg-logged text-bg"
            : "border-2 border-muted/40 text-transparent hover:border-accent"
        }`}
      >
        ✓
      </button>
    </div>
  );
}

function EditableNumber({
  value,
  onCommit,
  size = "sm",
  ariaLabel,
}: {
  value: number | null;
  onCommit: (value: number | null) => void;
  size?: "sm" | "lg";
  ariaLabel: string;
}) {
  const [draft, setDraft] = useState(value === null ? "" : String(value));

  const sizeClasses = size === "lg" ? "text-scoreboard font-semibold" : "text-base";

  return (
    <input
      className={`font-display w-14 shrink-0 rounded-md bg-bg px-1 py-1.5 text-center tabular-nums text-chalk outline-none focus-visible:bg-surface ${sizeClasses}`}
      inputMode="decimal"
      autoComplete="off"
      placeholder="—"
      value={draft}
      onChange={(e) => {
        const next = e.target.value;
        setDraft(next);
        if (next === "") {
          onCommit(null);
          return;
        }
        const parsed = Number(next);
        if (Number.isFinite(parsed)) {
          onCommit(parsed);
        }
      }}
      aria-label={ariaLabel}
    />
  );
}
