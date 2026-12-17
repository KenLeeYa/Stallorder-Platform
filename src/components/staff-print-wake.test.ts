import { expect, it } from "vitest";
import { pendingPrintIds } from "./staff-order-board-refresh";

it("wakes on an online pending transition, never for unchanged, offline, failed or already printed orders", () => {
  const rows = [
    {id:"local",source:"OFFLINE_POS",primaryPrintStatus:"PENDING"},
    {id:"paid",source:"STAFF_POS",primaryPrintStatus:"PENDING"},
    {id:"failed",source:"STAFF_POS",primaryPrintStatus:"FAILED"},
    {id:"printed",source:"STAFF_POS",primaryPrintStatus:"SUCCEEDED"},
  ] as const;
  const first = pendingPrintIds(rows).ids;
  expect([...first]).toEqual(["paid"]);
  expect(pendingPrintIds(rows, first).added).toBe(false);
  const next = pendingPrintIds([...rows, {id:"remote",source:"STAFF_POS",primaryPrintStatus:"PENDING"}], first);
  expect(next.added).toBe(true);
  expect([...next.ids]).toEqual(["paid","remote"]);
});
