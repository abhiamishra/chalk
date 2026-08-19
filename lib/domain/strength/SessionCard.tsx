"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { formatDateLabel } from "./format";
import { LoadDayList, LoadDifferentDay, type LoadableDay } from "./LoadPlanDay";
import { StartAnywayButton } from "./StartAnywayButton";
import type { serializeSession } from "./sessions";

export type SerializedSession = ReturnType<typeof serializeSession>;
type SerializedExercise = SerializedSession["exercises"][number];
type SerializedSet = SerializedExercise["sets"][number];

export function RestState({
  planDayName,
  loadableDays,
}: {
  planDayName: string;
  loadableDays: LoadableDay[];
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="text-label uppercase text-muted">Today</span>
      <h1 className="font-display text-2xl font-semibold text-chalk">Rest day</h1>
      <p className="text-label text-muted">
        {planDayName === "Rest" ? "No session planned for today." : `${planDayName} is a rest day.`}
      </p>
      <StartAnywayButton />
      <LoadDayList days={loadableDays} />
      <div className="flex items-center gap-4">
        <Link href="/plan" className="text-label text-accent-strong">
          Edit your plan
        </Link>
        <Link href="/history" className="text-label text-accent-strong">
          History
        </Link>
      </div>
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
  const router = useRouter();
  const [session, setSession] = useState(initialSession);
  const [addingExercise, setAddingExercise] = useState(false);
  const [leavingRest, setLeavingRest] = useState(false);
  const { schedule, status } = useAutosave();

  async function backToRestDay() {
    setLeavingRest(true);
    await fetch(`/api/session/${session.id}`, { method: "DELETE" });
    router.refresh();
  }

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

  async function addExercise(name: string) {
    const res = await fetch(`/api/session/${session.id}/exercises`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return;
    const created: SerializedExercise = await res.json();
    setSession((prev) => ({ ...prev, exercises: [...prev.exercises, created] }));
    setAddingExercise(false);
  }

  async function removeExercise(exerciseId: number) {
    setSession((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((exercise) => exercise.id !== exerciseId),
    }));
    await fetch(`/api/exercises/${exerciseId}`, { method: "DELETE" });
  }

  async function addSetToExercise(exerciseId: number, copyLast: boolean) {
    const res = await fetch(`/api/exercises/${exerciseId}/sets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ copyLast }),
    });
    if (!res.ok) return;
    const created: SerializedSet = await res.json();
    setSession((prev) => ({
      ...prev,
      exercises: prev.exercises.map((exercise) =>
        exercise.id === exerciseId ? { ...exercise, sets: [...exercise.sets, created] } : exercise,
      ),
    }));
  }

  async function removeSet(exerciseId: number, setId: number) {
    setSession((prev) => ({
      ...prev,
      exercises: prev.exercises.map((exercise) =>
        exercise.id === exerciseId
          ? { ...exercise, sets: exercise.sets.filter((set) => set.id !== setId) }
          : exercise,
      ),
    }));
    await fetch(`/api/sets/${setId}`, { method: "DELETE" });
  }

  function patchOverallRpe(overall_rpe: number) {
    setSession((prev) => ({ ...prev, overall_rpe }));
    schedule("session-overall-rpe", () => patchJson(`/api/session/${session.id}`, { overall_rpe }), 0);
  }

  function patchNotes(notes: string) {
    setSession((prev) => ({ ...prev, notes }));
    schedule("session-notes", () => patchJson(`/api/session/${session.id}`, { notes }));
  }

  function finishSession() {
    const finished_at = new Date().toISOString();
    setSession((prev) => ({ ...prev, finished_at }));
    schedule("session-finish", () => patchJson(`/api/session/${session.id}`, { finished_at }), 0);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 pb-28 pt-6">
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
          <Link href="/history" className="text-label text-accent-strong">
            History
          </Link>
          <Link href="/plan" className="text-label text-accent-strong">
            Plan
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        {!session.finished_at &&
          !session.exercises.some((exercise) => exercise.sets.some((set) => set.completed)) && (
            <LoadDifferentDay onLoaded={(loaded) => setSession(loaded)} />
          )}
        {session.exercises.length === 0 && (
          <div className="flex flex-col items-start gap-2">
            <p className="text-label text-muted">No exercises yet.</p>
            <button
              type="button"
              onClick={backToRestDay}
              disabled={leavingRest}
              className="text-label text-accent-strong disabled:opacity-50"
            >
              {leavingRest ? "…" : "Not training today? Back to rest day"}
            </button>
          </div>
        )}
        {session.exercises.map((exercise) => (
          <ExerciseSection
            key={exercise.id}
            exercise={exercise}
            onPatchExercise={(patch) => patchExercise(exercise.id, patch)}
            onRemoveExercise={() => removeExercise(exercise.id)}
            onPatchSet={(setId, patch, delay) => patchSet(exercise.id, setId, patch, delay)}
            onAddSet={(copyLast) => addSetToExercise(exercise.id, copyLast)}
            onRemoveSet={(setId) => removeSet(exercise.id, setId)}
          />
        ))}

        {addingExercise ? (
          <AddExerciseForm onCancel={() => setAddingExercise(false)} onSubmit={addExercise} />
        ) : (
          <button
            type="button"
            onClick={() => setAddingExercise(true)}
            className="rounded-xl bg-surface px-4 py-3 text-left text-label text-muted hover:text-chalk"
          >
            + Add exercise
          </button>
        )}
      </div>

      <section className="flex flex-col gap-3 rounded-2xl bg-surface p-4">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-label uppercase text-muted">Session effort</span>
            <span className="font-display tabular-nums text-chalk">{session.overall_rpe ?? "—"}</span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={session.overall_rpe ?? 5}
            onChange={(e) => patchOverallRpe(Number(e.target.value))}
            aria-label="Session effort (1-10)"
            className="mt-2 w-full accent-accent"
          />
        </div>
        <textarea
          value={session.notes ?? ""}
          onChange={(e) => patchNotes(e.target.value)}
          placeholder="Notes (optional)"
          rows={2}
          name="session-notes"
          autoComplete="off"
          className="w-full resize-none rounded-lg bg-surface-raised px-3 py-2 text-chalk outline-none placeholder:text-muted"
        />
      </section>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-white/5 bg-surface/95 backdrop-blur">
        <div
          className="mx-auto max-w-md p-4"
          style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
        >
          {session.finished_at ? (
            <div className="flex items-center justify-center gap-2 rounded-xl bg-surface-raised py-3 text-logged">
              <span aria-hidden>✓</span>
              <span className="font-medium">Finished</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={finishSession}
              className="w-full rounded-xl bg-accent py-3 font-medium text-chalk"
            >
              Finish session
            </button>
          )}
        </div>
      </nav>
    </main>
  );
}

function ExerciseSection({
  exercise,
  onPatchExercise,
  onRemoveExercise,
  onPatchSet,
  onAddSet,
  onRemoveSet,
}: {
  exercise: SerializedExercise;
  onPatchExercise: (patch: Partial<Pick<SerializedExercise, "name">>) => void;
  onRemoveExercise: () => void;
  onPatchSet: (
    setId: number,
    patch: Partial<Pick<SerializedSet, "weight" | "reps" | "rpe" | "completed">>,
    delay?: number,
  ) => void;
  onAddSet: (copyLast: boolean) => void;
  onRemoveSet: (setId: number) => void;
}) {
  const currentIndex = exercise.sets.findIndex((set) => !set.completed);

  return (
    <section className="rounded-2xl bg-surface p-4">
      <div className="flex items-center gap-2">
        <input
          className="min-w-0 flex-1 rounded-lg bg-transparent font-display text-base font-medium text-chalk outline-none focus-visible:bg-surface-raised"
          value={exercise.name}
          onChange={(e) => onPatchExercise({ name: e.target.value })}
          aria-label="Exercise name"
          name={`exercise-title-${exercise.id}`}
          autoComplete="off"
        />
        <button
          type="button"
          onClick={onRemoveExercise}
          aria-label="Remove exercise"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl text-danger transition-colors hover:bg-danger/10"
        >
          ×
        </button>
      </div>

      <div className="mt-3 flex flex-col gap-1.5">
        {exercise.sets.length === 0 && <p className="text-label text-muted">No sets yet.</p>}
        {exercise.sets.map((set, index) => (
          <SetRow
            key={set.id}
            set={set}
            index={index}
            isCurrent={index === currentIndex}
            onPatch={(patch, delay) => onPatchSet(set.id, patch, delay)}
            onRemove={() => onRemoveSet(set.id)}
          />
        ))}
      </div>

      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => onAddSet(false)}
          className="rounded-lg bg-surface-raised px-3 py-2 text-label text-muted hover:text-chalk"
        >
          + Add set
        </button>
        {exercise.sets.length > 0 && (
          <button
            type="button"
            onClick={() => onAddSet(true)}
            className="rounded-lg bg-surface-raised px-3 py-2 text-label text-muted hover:text-chalk"
          >
            Copy last set
          </button>
        )}
      </div>
    </section>
  );
}

function SetRow({
  set,
  index,
  isCurrent,
  onPatch,
  onRemove,
}: {
  set: SerializedSet;
  index: number;
  isCurrent: boolean;
  onPatch: (
    patch: Partial<Pick<SerializedSet, "weight" | "reps" | "rpe" | "completed">>,
    delay?: number,
  ) => void;
  onRemove: () => void;
}) {
  return (
    <div
      className={`flex flex-col gap-2 rounded-lg px-3 ${isCurrent ? "bg-surface-raised py-3" : "py-2"}`}
    >
      <div className="flex items-center gap-2">
        <span className={`w-8 shrink-0 text-label uppercase ${set.completed ? "text-logged" : "text-muted"}`}>
          #{index + 1}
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

        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove set"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl text-danger transition-colors hover:bg-danger/10"
        >
          ×
        </button>
      </div>

      <div className="flex items-center gap-2 pl-10">
        <span className="text-label text-muted">RPE</span>
        <RpeStepper value={set.rpe} onChange={(rpe) => onPatch({ rpe }, 0)} />
      </div>
    </div>
  );
}

/** Per-set effort stepper, 6-10 in 0.5 steps — distinct from the plain
 * tap-to-edit weight/reps fields per CLAUDE.md §15 phase split. Stepping
 * down from 6 clears it back to unset. */
function RpeStepper({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  function decrement() {
    if (value === null) return;
    onChange(value - 0.5 < 6 ? null : value - 0.5);
  }
  function increment() {
    onChange(value === null ? 6 : Math.min(10, value + 0.5));
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={decrement}
        aria-label="Decrease RPE"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bg text-muted hover:text-chalk"
      >
        −
      </button>
      <span className="w-7 text-center font-display tabular-nums text-chalk">{value ?? "—"}</span>
      <button
        type="button"
        onClick={increment}
        aria-label="Increase RPE"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bg text-muted hover:text-chalk"
      >
        +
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

function AddExerciseForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (name: string) => void;
}) {
  const [name, setName] = useState("");

  return (
    <form
      className="flex items-center gap-3 rounded-xl bg-surface p-3"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        onSubmit(trimmed);
      }}
    >
      <input
        className="min-w-0 flex-1 rounded-md bg-surface-raised px-3 py-2 font-display text-base text-chalk outline-none"
        placeholder="Exercise title"
        value={name}
        onChange={(e) => setName(e.target.value)}
        name="new-session-exercise-title"
        autoComplete="off"
        autoFocus
      />
      <button type="submit" className="rounded-md bg-accent px-3 py-2 text-chalk">
        Add
      </button>
      <button type="button" onClick={onCancel} className="text-muted">
        Cancel
      </button>
    </form>
  );
}
