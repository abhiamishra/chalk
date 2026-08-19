import { getWeeklyPlan } from "@/lib/domain/strength/planDays";
import { getTodaySessionOrRest, serializeSession } from "@/lib/domain/strength/sessions";
import { RestState, SessionCard } from "@/lib/domain/strength/SessionCard";

export default async function CardPage() {
  const result = await getTodaySessionOrRest();

  if (result.status === "rest") {
    const week = await getWeeklyPlan();
    const loadableDays = week
      .filter((day) => !day.isRest && day.exercises.length > 0)
      .map((day) => ({ weekday: day.weekday, name: day.name, exerciseCount: day.exercises.length }));
    return <RestState planDayName={result.planDayName} loadableDays={loadableDays} />;
  }

  return <SessionCard session={serializeSession(result.session)} />;
}
