const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export type TodayInTimezone = {
  /** YYYY-MM-DD in the given IANA timezone. */
  date: string;
  /** 0 = Sunday ... 6 = Saturday, matching JS Date#getDay() convention. */
  weekday: number;
};

/**
 * Computes "today" in a specific IANA timezone rather than the server's
 * local time or UTC — see CLAUDE.md §16 ("most likely bug"). Uses
 * Intl.DateTimeFormat so DST transitions are handled correctly.
 */
export function getTodayInTimezone(timezone: string, now: Date = new Date()): TodayInTimezone {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(now);

  const byType: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") byType[part.type] = part.value;
  }

  return {
    date: `${byType.year}-${byType.month}-${byType.day}`,
    weekday: WEEKDAY_INDEX[byType.weekday],
  };
}
