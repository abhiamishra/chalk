/** Parses a Y-M-D date string as plain calendar components (not a UTC
 * instant) so the weekday can't drift a day depending on the server's
 * local timezone. Shared by the card and history views (server + client). */
export function formatDateLabel(dateStr: string): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(date);
}
