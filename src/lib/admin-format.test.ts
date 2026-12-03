import { describe, expect, it } from "vitest";
import { formatAdminDate } from "./admin-format";

describe("Taipei admin dates", () => {
  it.each([
    ["2026-12-02T00:00:00Z", "2026/12/02 08:00", "2026/12/02"],
    ["2026-12-02T17:05:00Z", "2026/12/03 01:05", "2026/12/03"],
    [new Date("2026-12-31T16:00:00Z"), "2027/01/01 00:00", "2027/01/01"],
    ["2026-07-27", "2026/07/27 08:00", "2026/07/27"],
  ] as const)("formats %s independently of the browser locale", (input, time, date) => {
    expect(formatAdminDate(input, "time")).toBe(time);
    expect(formatAdminDate(input)).toBe(date);
  });
  it.each([null, undefined, "", "invalid", "2026-02-30", "2026-02-30T16:00:00Z", new Date(NaN)])("handles missing or invalid input %s", value => {
    expect(formatAdminDate(value, "time")).toBe("—");
  });
});
