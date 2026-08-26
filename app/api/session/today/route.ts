import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/core/currentUser";
import {
  attachPreviousPerformance,
  getTodaySessionOrRest,
  loadPlanDayIntoToday,
  serializeSession,
  startSessionAnyway,
} from "@/lib/domain/strength/sessions";

export async function GET() {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const result = await getTodaySessionOrRest(userId);
  if (result.status === "rest") {
    return NextResponse.json({ rest: true, date: result.date, plan_day_name: result.planDayName });
  }
  const session = await attachPreviousPerformance(userId, serializeSession(result.session));
  return NextResponse.json({ rest: false, session });
}

/** Force-creates today's session. With no body this is "start a session anyway"
 * on a rest day (§6); with `{ weekday }` it loads that plan day's workout into
 * today instead — replacing today's session only if nothing is logged yet. */
export async function POST(request: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let weekday: unknown;
  try {
    const body = await request.json();
    weekday = body?.weekday;
  } catch {
    // No JSON body — plain "start anyway".
  }

  if (weekday === undefined || weekday === null) {
    const created = await startSessionAnyway(userId);
    const session = await attachPreviousPerformance(userId, serializeSession(created));
    return NextResponse.json({ rest: false, session });
  }

  if (typeof weekday !== "number" || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
    return NextResponse.json({ error: "weekday must be an integer 0-6" }, { status: 400 });
  }

  const result = await loadPlanDayIntoToday(userId, weekday);
  if (result.status === "invalid-day") {
    return NextResponse.json({ error: "That day has no planned workout" }, { status: 400 });
  }
  if (result.status === "already-logged") {
    return NextResponse.json({ error: "Sets are already logged today" }, { status: 409 });
  }
  const session = await attachPreviousPerformance(userId, serializeSession(result.session));
  return NextResponse.json({ rest: false, session });
}
