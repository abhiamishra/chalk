import { NextResponse } from "next/server";
import { getTodaySessionOrRest, serializeSession, startSessionAnyway } from "@/lib/domain/strength/sessions";

export async function GET() {
  const result = await getTodaySessionOrRest();
  if (result.status === "rest") {
    return NextResponse.json({ rest: true, date: result.date, plan_day_name: result.planDayName });
  }
  return NextResponse.json({ rest: false, session: serializeSession(result.session) });
}

/** "Start a session anyway" on a rest day (§6) — force-creates today's session. */
export async function POST() {
  const session = await startSessionAnyway();
  return NextResponse.json({ rest: false, session: serializeSession(session) });
}
