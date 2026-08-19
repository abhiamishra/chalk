"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { serializeSession } from "./sessions";

type SerializedSession = ReturnType<typeof serializeSession>;

export type LoadableDay = {
  weekday: number;
  name: string;
  exerciseCount: number;
};

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

async function postLoadDay(weekday: number): Promise<{ ok: boolean; status: number; session?: SerializedSession }> {
  const res = await fetch("/api/session/today", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ weekday }),
  });
  if (!res.ok) return { ok: false, status: res.status };
  const data = await res.json();
  return { ok: true, status: res.status, session: data.session };
}

function DayRow({
  day,
  loading,
  onSelect,
}: {
  day: LoadableDay;
  loading: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={loading}
      className="flex w-full items-baseline justify-between gap-3 rounded-xl bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-raised disabled:opacity-50"
    >
      <span className="min-w-0 truncate font-display font-medium text-chalk">{day.name}</span>
      <span className="shrink-0 text-label text-muted">
        {WEEKDAY_NAMES[day.weekday]} · {day.exerciseCount} {day.exerciseCount === 1 ? "exercise" : "exercises"}
      </span>
    </button>
  );
}

/** Rest-day variant: list of the week's training days; picking one loads it
 * into today. Quieter than the primary "Start a session anyway" button. */
export function LoadDayList({ days }: { days: LoadableDay[] }) {
  const router = useRouter();
  const [loadingWeekday, setLoadingWeekday] = useState<number | null>(null);

  if (days.length === 0) return null;

  return (
    <div className="flex w-full flex-col gap-2">
      <span className="text-label uppercase text-muted">Or do another day&apos;s workout</span>
      {days.map((day) => (
        <DayRow
          key={day.weekday}
          day={day}
          loading={loadingWeekday !== null}
          onSelect={async () => {
            setLoadingWeekday(day.weekday);
            const result = await postLoadDay(day.weekday);
            if (result.ok) {
              router.refresh();
            } else {
              setLoadingWeekday(null);
            }
          }}
        />
      ))}
    </div>
  );
}

/** Session-card variant: shown only while nothing is logged. Fetches the plan
 * on open and replaces today's card with the chosen day's workout. */
export function LoadDifferentDay({ onLoaded }: { onLoaded: (session: SerializedSession) => void }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<LoadableDay[] | null>(null);
  const [loadingWeekday, setLoadingWeekday] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function openPicker() {
    setOpen(true);
    setError(null);
    if (days) return;
    const res = await fetch("/api/plan");
    if (!res.ok) {
      setError("Couldn't load your plan.");
      return;
    }
    const data = await res.json();
    const loadable: LoadableDay[] = (data.days ?? [])
      .filter((day: { is_rest: boolean; exercises: unknown[] }) => !day.is_rest && day.exercises.length > 0)
      .map((day: { weekday: number; name: string; exercises: unknown[] }) => ({
        weekday: day.weekday,
        name: day.name,
        exerciseCount: day.exercises.length,
      }));
    setDays(loadable);
  }

  if (!open) {
    return (
      <button type="button" onClick={openPicker} className="self-start text-label text-accent-strong">
        Load a different day&apos;s workout
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface-raised p-3">
      <div className="flex items-center justify-between">
        <span className="text-label uppercase text-muted">Load a different day</span>
        <button type="button" onClick={() => setOpen(false)} className="text-label text-muted hover:text-chalk">
          Cancel
        </button>
      </div>
      <p className="text-label text-muted">Replaces what&apos;s on today&apos;s card.</p>
      {error && <p className="text-label text-danger">{error}</p>}
      {days === null && !error && <p className="text-label text-muted">Loading…</p>}
      {days !== null && days.length === 0 && (
        <p className="text-label text-muted">No training days in your plan yet.</p>
      )}
      {days?.map((day) => (
        <DayRow
          key={day.weekday}
          day={day}
          loading={loadingWeekday !== null}
          onSelect={async () => {
            setLoadingWeekday(day.weekday);
            const result = await postLoadDay(day.weekday);
            setLoadingWeekday(null);
            if (result.ok && result.session) {
              setOpen(false);
              onLoaded(result.session);
            } else {
              setError(
                result.status === 409
                  ? "Can't switch — sets are already logged today."
                  : "Couldn't load that day's workout.",
              );
            }
          }}
        />
      ))}
    </div>
  );
}
