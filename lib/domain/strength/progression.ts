// Progressive-overload math. Pure functions, safe to import from server or
// client (no db, no React). Used by the card's Finish recap to judge whether
// today beat, matched, or fell short of last time — see CLAUDE.md §10 prompt.

/** A logged set reduced to what the comparison needs. */
export type ComparableSet = { weight: number | null; reps: number | null; completed: boolean };

/** Epley estimated 1-rep max: folds weight and reps into one comparable number
 * so 185×8 correctly reads as "more" than 185×5. Drifts high past ~10-12 reps,
 * which is fine — it only drives the ↑/→/↓ arrow, never the displayed numbers. */
export function estimatedOneRepMax(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

/** The completed set with the highest e1RM. Ignores warm-ups implicitly (they
 * have a lower e1RM) and any set missing weight or reps. Null when nothing
 * comparable was logged. */
export function bestSet(sets: ComparableSet[]): { weight: number; reps: number } | null {
  let best: { weight: number; reps: number } | null = null;
  let bestE1rm = -Infinity;
  for (const set of sets) {
    if (!set.completed || set.weight === null || set.reps === null) continue;
    const e1rm = estimatedOneRepMax(set.weight, set.reps);
    if (e1rm > bestE1rm) {
      bestE1rm = e1rm;
      best = { weight: set.weight, reps: set.reps };
    }
  }
  return best;
}

export type Trend = "up" | "same" | "down";

/** Compares two best sets by e1RM with a deadband (default ±2%) so trivial
 * fluctuations read as "matched" rather than a jittery up/down. Returns null
 * when either side has no comparable set. */
export function trend(
  today: { weight: number; reps: number } | null,
  last: { weight: number; reps: number } | null,
  deadband = 0.02,
): Trend | null {
  if (!today || !last) return null;
  const todayE1rm = estimatedOneRepMax(today.weight, today.reps);
  const lastE1rm = estimatedOneRepMax(last.weight, last.reps);
  const ratio = todayE1rm / lastE1rm - 1;
  if (ratio > deadband) return "up";
  if (ratio < -deadband) return "down";
  return "same";
}
