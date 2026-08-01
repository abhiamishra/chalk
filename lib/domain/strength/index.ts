// The one bridge /lib/core is allowed to import from (via coach.config.ts).
// Do not import this module's internals directly from /lib/core — see the
// quarantine rule in CLAUDE.md §4.
export * as schema from "./schema";
export { starterPreset } from "./seedPlans";
export { ensurePlanDaysSeeded, getWeeklyPlan, getPlanDayByWeekday, applyPreset } from "./planDays";
export {
  getTodaySessionOrRest,
  startSessionAnyway,
  serializeSession,
  updateSession,
  updateSessionExercise,
  updateSet,
  addSessionExercise,
  deleteSessionExercise,
  addSet,
  deleteSet,
} from "./sessions";

export const domainName = "strength" as const;
