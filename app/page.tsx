import { getTodaySessionOrRest, serializeSession } from "@/lib/domain/strength/sessions";
import { RestState, SessionCard } from "@/lib/domain/strength/SessionCard";

export default async function CardPage() {
  const result = await getTodaySessionOrRest();

  if (result.status === "rest") {
    return <RestState planDayName={result.planDayName} />;
  }

  return <SessionCard session={serializeSession(result.session)} />;
}
