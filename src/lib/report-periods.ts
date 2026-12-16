// Keep the input's chronological order and use the UTC business date for both buckets.
export function groupReportPeriods<T extends { businessDate: Date }>(rows: readonly T[]) {
  const days = new Map<string, T[]>();
  const weeks = new Map<string, T[]>();
  function append(groups: Map<string, T[]>, key: string, row: T) {
    const bucket = groups.get(key);
    if (bucket) bucket.push(row);
    else groups.set(key, [row]);
  }
  for (const row of rows) {
    const date = new Date(row.businessDate);
    append(days, date.toISOString().slice(0, 10), row);
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    append(weeks, date.toISOString().slice(0, 10), row);
  }
  return { days, weeks };
}
