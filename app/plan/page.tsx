import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/core/currentUser";
import { getWeeklyPlan } from "@/lib/domain/strength/planDays";
import { PlanBuilder, type PlanDayData } from "@/lib/domain/strength/PlanBuilder";

export default async function PlanPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser) redirect("/login");

  const days = await getWeeklyPlan(currentUser.id);

  const initialDays: PlanDayData[] = days.map((day) => ({
    id: day.id,
    weekday: day.weekday,
    name: day.name,
    is_rest: day.isRest,
    exercises: day.exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      order_index: exercise.orderIndex,
      target_sets: exercise.targetSets,
      target_reps: exercise.targetReps,
      target_weight: exercise.targetWeight,
    })),
  }));

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-4 px-4 py-6">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-xl font-semibold tracking-tight">Your plan</h1>
        <div className="flex items-center gap-4">
          {currentUser.isAdmin && (
            <Link href="/admin/users" className="text-label text-accent-strong">
              Manage users
            </Link>
          )}
          <Link href="/history" className="text-label text-accent-strong">
            History
          </Link>
          <Link href="/" className="text-label text-accent-strong">
            Back to today
          </Link>
        </div>
      </header>
      <p className="text-label text-muted">
        Edit any day any time — changes apply to future sessions, not ones you&apos;ve already logged.
      </p>
      <PlanBuilder initialDays={initialDays} />
    </main>
  );
}
