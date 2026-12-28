import { calendarDateInTimeZone } from "@/lib/date-time";

export type DatePreset = "TODAY" | "YESTERDAY" | "WEEK" | "MONTH" | "CUSTOM";

export function taipeiToday() {
  return calendarDateInTimeZone(new Date(), "Asia/Taipei");
}

export function presetRange(preset: Exclude<DatePreset, "CUSTOM">, today = taipeiToday()) {
  const date = new Date(`${today}T00:00:00.000Z`);
  if (preset === "YESTERDAY") return { dateFrom: addDays(date, -1), dateTo: addDays(date, -1) };
  if (preset === "WEEK") {
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    return { dateFrom: addDays(date, -mondayOffset), dateTo: today };
  }
  if (preset === "MONTH") return { dateFrom: `${today.slice(0, 8)}01`, dateTo: today };
  return { dateFrom: today, dateTo: today };
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}
