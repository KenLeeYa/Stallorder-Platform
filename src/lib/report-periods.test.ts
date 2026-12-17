import { expect, it } from "vitest";
import { groupReportPeriods } from "./report-periods";

it("groups multiple stalls once per UTC day and Monday without moving Sunday into the next week", () => {
  const rows = ["2026-12-13", "2026-12-13", "2026-12-14", "2026-12-15"].map(date => ({businessDate:new Date(date)}));
  const { days, weeks } = groupReportPeriods(rows);
  expect([...days]).toEqual([["2026-12-13", rows.slice(0,2)], ["2026-12-14", [rows[2]]], ["2026-12-15", [rows[3]]]]);
  expect([...weeks]).toEqual([["2026-12-07",rows.slice(0,2)],["2026-12-14",rows.slice(2)]]);
  expect(groupReportPeriods([])).toEqual({days:new Map(),weeks:new Map()});
});
