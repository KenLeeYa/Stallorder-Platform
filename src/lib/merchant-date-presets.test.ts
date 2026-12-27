import { afterEach, expect, it, vi } from "vitest";
import { presetRange } from "./merchant-date-presets";

afterEach(() => {
  vi.useRealTimers();
});

it("recomputes Taipei presets across midnight even when the page stays open", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-31T15:59:59Z"));
  expect(presetRange("TODAY")).toEqual({ dateFrom: "2026-12-31", dateTo: "2026-12-31" });
  vi.advanceTimersByTime(1000);
  expect(presetRange("TODAY")).toEqual({ dateFrom: "2027-01-01", dateTo: "2027-01-01" });
  expect(presetRange("YESTERDAY")).toEqual({ dateFrom: "2026-12-31", dateTo: "2026-12-31" });
  expect(presetRange("WEEK")).toEqual({ dateFrom: "2026-12-28", dateTo: "2027-01-01" });
  expect(presetRange("MONTH")).toEqual({ dateFrom: "2027-01-01", dateTo: "2027-01-01" });
});
