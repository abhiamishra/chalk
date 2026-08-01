"use client";

import { useState } from "react";

export type PlanExerciseData = {
  id: number;
  name: string;
  order_index: number;
  target_sets: number;
  target_reps: number;
  target_weight: number | null;
};

export type PlanDayData = {
  id: number;
  weekday: number;
  name: string;
  is_rest: boolean;
  exercises: PlanExerciseData[];
};

const WEEKDAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function sortByOrder(exercises: PlanExerciseData[]): PlanExerciseData[] {
  return [...exercises].sort((a, b) => a.order_index - b.order_index);
}

export function PlanBuilder({ initialDays }: { initialDays: PlanDayData[] }) {
  const [days, setDays] = useState<PlanDayData[]>(initialDays);
  const [openDayId, setOpenDayId] = useState<number | null>(null);

  function updateDayLocal(dayId: number, patch: Partial<PlanDayData>) {
    setDays((prev) => prev.map((day) => (day.id === dayId ? { ...day, ...patch } : day)));
  }

  async function patchDay(dayId: number, patch: { name?: string; is_rest?: boolean }) {
    updateDayLocal(dayId, patch);
    await fetch(`/api/plan/days/${dayId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  }

  async function addExercise(
    dayId: number,
    input: { name: string; target_sets: number; target_reps: number; target_weight: number | null },
  ) {
    const res = await fetch(`/api/plan/days/${dayId}/exercises`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return;
    const created: PlanExerciseData = await res.json();
    setDays((prev) =>
      prev.map((day) => (day.id === dayId ? { ...day, exercises: [...day.exercises, created] } : day)),
    );
  }

  async function patchExercise(
    dayId: number,
    exerciseId: number,
    patch: Partial<Pick<PlanExerciseData, "name" | "target_sets" | "target_reps" | "target_weight" | "order_index">>,
  ) {
    setDays((prev) =>
      prev.map((day) =>
        day.id === dayId
          ? {
              ...day,
              exercises: day.exercises.map((exercise) =>
                exercise.id === exerciseId ? { ...exercise, ...patch } : exercise,
              ),
            }
          : day,
      ),
    );
    await fetch(`/api/plan-exercises/${exerciseId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  }

  async function removeExercise(dayId: number, exerciseId: number) {
    setDays((prev) =>
      prev.map((day) =>
        day.id === dayId
          ? { ...day, exercises: day.exercises.filter((exercise) => exercise.id !== exerciseId) }
          : day,
      ),
    );
    await fetch(`/api/plan-exercises/${exerciseId}`, { method: "DELETE" });
  }

  async function moveExercise(dayId: number, exerciseId: number, direction: -1 | 1) {
    const day = days.find((d) => d.id === dayId);
    if (!day) return;
    const ordered = sortByOrder(day.exercises);
    const index = ordered.findIndex((exercise) => exercise.id === exerciseId);
    const swapIndex = index + direction;
    if (index === -1 || swapIndex < 0 || swapIndex >= ordered.length) return;

    const a = ordered[index];
    const b = ordered[swapIndex];
    await Promise.all([
      patchExercise(dayId, a.id, { order_index: b.order_index }),
      patchExercise(dayId, b.id, { order_index: a.order_index }),
    ]);
  }

  return (
    <div className="flex flex-col gap-3">
      {days.map((day) => (
        <DayCard
          key={day.id}
          day={day}
          isOpen={openDayId === day.id}
          onToggleOpen={() => setOpenDayId((prev) => (prev === day.id ? null : day.id))}
          onPatchDay={(patch) => patchDay(day.id, patch)}
          onAddExercise={(input) => addExercise(day.id, input)}
          onPatchExercise={(exerciseId, patch) => patchExercise(day.id, exerciseId, patch)}
          onRemoveExercise={(exerciseId) => removeExercise(day.id, exerciseId)}
          onMoveExercise={(exerciseId, direction) => moveExercise(day.id, exerciseId, direction)}
        />
      ))}
    </div>
  );
}

function DayCard({
  day,
  isOpen,
  onToggleOpen,
  onPatchDay,
  onAddExercise,
  onPatchExercise,
  onRemoveExercise,
  onMoveExercise,
}: {
  day: PlanDayData;
  isOpen: boolean;
  onToggleOpen: () => void;
  onPatchDay: (patch: { name?: string; is_rest?: boolean }) => void;
  onAddExercise: (input: {
    name: string;
    target_sets: number;
    target_reps: number;
    target_weight: number | null;
  }) => void;
  onPatchExercise: (
    exerciseId: number,
    patch: Partial<Pick<PlanExerciseData, "name" | "target_sets" | "target_reps" | "target_weight">>,
  ) => void;
  onRemoveExercise: (exerciseId: number) => void;
  onMoveExercise: (exerciseId: number, direction: -1 | 1) => void;
}) {
  const [nameDraft, setNameDraft] = useState(day.name);
  const [adding, setAdding] = useState(false);
  const exercises = sortByOrder(day.exercises);

  return (
    <section className="overflow-hidden rounded-2xl bg-surface">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between gap-3 p-4 text-left"
      >
        <div className="flex min-w-0 flex-col">
          <span className="text-label uppercase text-muted">{WEEKDAY_LABELS[day.weekday]}</span>
          <span className="truncate font-display text-lg font-medium text-chalk">{day.name}</span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-label text-muted">
            {day.is_rest ? "Rest" : `${exercises.length} exercise${exercises.length === 1 ? "" : "s"}`}
          </span>
          <span
            aria-hidden
            className={`text-muted transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          >
            ⌄
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="flex flex-col gap-3 border-t border-white/5 p-4 pt-3">
          <div className="flex flex-col gap-2">
            <input
              className="min-w-0 rounded-lg bg-surface-raised px-3 py-2.5 font-display text-base font-medium text-chalk outline-none focus-visible:bg-bg"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => nameDraft.trim() && onPatchDay({ name: nameDraft.trim() })}
              aria-label={`${WEEKDAY_LABELS[day.weekday]} session title`}
              name={`day-title-${day.id}`}
              autoComplete="off"
            />
            <label className="flex items-center gap-2 text-label text-muted">
              <input
                type="checkbox"
                checked={day.is_rest}
                onChange={(e) => onPatchDay({ is_rest: e.target.checked })}
              />
              Rest day
            </label>
          </div>

          {!day.is_rest && (
            <div className="flex flex-col gap-3">
              {exercises.map((exercise, index) => (
                <ExerciseCard
                  key={exercise.id}
                  exercise={exercise}
                  canMoveUp={index > 0}
                  canMoveDown={index < exercises.length - 1}
                  onPatch={(patch) => onPatchExercise(exercise.id, patch)}
                  onRemove={() => onRemoveExercise(exercise.id)}
                  onMove={(direction) => onMoveExercise(exercise.id, direction)}
                />
              ))}

              {adding ? (
                <AddExerciseForm
                  onCancel={() => setAdding(false)}
                  onSubmit={(input) => {
                    onAddExercise(input);
                    setAdding(false);
                  }}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="rounded-lg bg-surface-raised px-3 py-2.5 text-left text-label text-muted hover:text-chalk"
                >
                  + Add exercise
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// Vertical layout, mobile-first: the exercise name gets its own full-width
// line so it's actually readable while typing; sets/reps/weight and the
// reorder controls sit on a second row below it.
function ExerciseCard({
  exercise,
  canMoveUp,
  canMoveDown,
  onPatch,
  onRemove,
  onMove,
}: {
  exercise: PlanExerciseData;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onPatch: (patch: Partial<Pick<PlanExerciseData, "name" | "target_sets" | "target_reps" | "target_weight">>) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
}) {
  const [name, setName] = useState(exercise.name);

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-surface-raised p-3">
      <div className="flex items-center gap-2">
        <input
          className="min-w-0 flex-1 rounded-md bg-bg px-3 py-2 font-display text-base text-chalk outline-none focus-visible:bg-surface"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => name.trim() && onPatch({ name: name.trim() })}
          aria-label="Exercise title"
          name={`exercise-title-${exercise.id}`}
          autoComplete="off"
        />
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove exercise"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl text-danger transition-colors hover:bg-danger/10"
        >
          ×
        </button>
      </div>

      <div className="flex items-end justify-between gap-2">
        <div className="flex items-center gap-3">
          <LabeledNumberField
            label="Sets"
            value={exercise.target_sets}
            onCommit={(value) => value !== "" && onPatch({ target_sets: value })}
          />
          <LabeledNumberField
            label="Reps"
            value={exercise.target_reps}
            onCommit={(value) => value !== "" && onPatch({ target_reps: value })}
          />
          <LabeledNumberField
            label="Weight (lb)"
            value={exercise.target_weight ?? ""}
            allowEmpty
            onCommit={(value) => onPatch({ target_weight: value === "" ? null : value })}
          />
        </div>

        <div className="flex shrink-0 flex-col items-center gap-0.5">
          <button
            type="button"
            disabled={!canMoveUp}
            onClick={() => onMove(-1)}
            aria-label="Move up"
            className="px-1 text-muted disabled:opacity-20"
          >
            ▲
          </button>
          <button
            type="button"
            disabled={!canMoveDown}
            onClick={() => onMove(1)}
            aria-label="Move down"
            className="px-1 text-muted disabled:opacity-20"
          >
            ▼
          </button>
        </div>
      </div>
    </div>
  );
}

function LabeledNumberField({
  label,
  value,
  onCommit,
  allowEmpty = false,
}: {
  label: string;
  value: number | "";
  onCommit: (value: number | "") => void;
  allowEmpty?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-label text-muted">{label}</span>
      <NumberField label={label} value={value} onCommit={onCommit} allowEmpty={allowEmpty} />
    </div>
  );
}

function NumberField({
  label,
  value,
  onCommit,
  allowEmpty = false,
}: {
  label: string;
  value: number | "";
  onCommit: (value: number | "") => void;
  allowEmpty?: boolean;
}) {
  const [draft, setDraft] = useState(String(value));

  return (
    <input
      className="font-display w-14 shrink-0 rounded-md bg-bg px-1 py-2 text-center text-base tabular-nums text-chalk outline-none focus-visible:bg-surface"
      inputMode="numeric"
      autoComplete="off"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft === "" && allowEmpty) {
          onCommit("");
          return;
        }
        const parsed = Number(draft);
        if (Number.isFinite(parsed)) {
          onCommit(parsed);
        } else {
          setDraft(String(value));
        }
      }}
      aria-label={label}
    />
  );
}

function AddExerciseForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (input: { name: string; target_sets: number; target_reps: number; target_weight: number | null }) => void;
}) {
  const [name, setName] = useState("");
  const [sets, setSets] = useState("3");
  const [reps, setReps] = useState("10");
  const [weight, setWeight] = useState("");

  return (
    <form
      className="flex flex-col gap-3 rounded-lg bg-surface-raised p-3"
      autoComplete="off"
      onSubmit={(e) => {
        e.preventDefault();
        const trimmedName = name.trim();
        const setsNum = Number(sets);
        const repsNum = Number(reps);
        if (!trimmedName || !Number.isFinite(setsNum) || !Number.isFinite(repsNum)) return;
        onSubmit({
          name: trimmedName,
          target_sets: setsNum,
          target_reps: repsNum,
          target_weight: weight === "" ? null : Number(weight),
        });
      }}
    >
      <input
        className="min-w-0 rounded-md bg-bg px-3 py-2 font-display text-base text-chalk outline-none"
        placeholder="Exercise title"
        value={name}
        onChange={(e) => setName(e.target.value)}
        name="new-exercise-title"
        autoComplete="off"
        autoFocus
      />
      <div className="flex items-center gap-3">
        <div className="flex flex-col items-center gap-1">
          <span className="text-label text-muted">Sets</span>
          <input
            className="font-display w-14 rounded-md bg-bg px-1 py-2 text-center text-base tabular-nums text-chalk outline-none"
            inputMode="numeric"
            autoComplete="off"
            value={sets}
            onChange={(e) => setSets(e.target.value)}
            aria-label="sets"
          />
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-label text-muted">Reps</span>
          <input
            className="font-display w-14 rounded-md bg-bg px-1 py-2 text-center text-base tabular-nums text-chalk outline-none"
            inputMode="numeric"
            autoComplete="off"
            value={reps}
            onChange={(e) => setReps(e.target.value)}
            aria-label="reps"
          />
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-label text-muted">Weight (lb)</span>
          <input
            className="font-display w-14 rounded-md bg-bg px-1 py-2 text-center text-base tabular-nums text-chalk outline-none"
            inputMode="numeric"
            autoComplete="off"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            aria-label="target weight"
          />
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="flex-1 rounded-md bg-accent py-2 text-chalk">
          Add
        </button>
        <button type="button" onClick={onCancel} className="text-muted">
          Cancel
        </button>
      </div>
    </form>
  );
}
