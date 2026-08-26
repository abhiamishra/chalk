import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/core/currentUser";
import { getWeeklyPlan } from "@/lib/domain/strength/planDays";
import {
  attachPreviousPerformance,
  getTodaySessionOrRest,
  isTodayRestDay,
  serializeSession,
} from "@/lib/domain/strength/sessions";
import { RestState, SessionCard } from "@/lib/domain/strength/SessionCard";

export default async function CardPage() {
  const userId = await getCurrentUserId();
  if (!userId) redirect("/login");

  const result = await getTodaySessionOrRest(userId);

  if (result.status === "rest") {
    const week = await getWeeklyPlan(userId);
    const loadableDays = week
      .filter((day) => !day.isRest && day.exercises.length > 0)
      .map((day) => ({ weekday: day.weekday, name: day.name, exerciseCount: day.exercises.length }));
    return <RestState planDayName={result.planDayName} loadableDays={loadableDays} />;
  }

  const session = await attachPreviousPerformance(userId, serializeSession(result.session));
  const todayIsRest = await isTodayRestDay(userId);
  return <SessionCard session={session} todayIsRest={todayIsRest} />;
}
