import { formatTaipeiDateTime } from "./date-time";

export function formatAdminDate(value: string | Date | number | null | undefined, precision: "date" | "time" = "date") {
  if (value == null || value === "") return "—";
  // JavaScript normalizes impossible ISO calendar dates (e.g. February 30) into March.
  if (typeof value === "string") {
    const calendarDay = /^\d{4}-\d{2}-\d{2}(?=T|$)/.exec(value)?.[0];
    if (calendarDay) {
      const midnight = new Date(calendarDay + "T00:00:00Z");
      if (Number.isNaN(midnight.getTime()) || !midnight.toISOString().startsWith(calendarDay)) return "—";
    }
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return formatTaipeiDateTime(date).slice(0, precision === "time" ? 16 : 10);
}
