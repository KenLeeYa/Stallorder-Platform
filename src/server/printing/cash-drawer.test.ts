import type { Prisma, PrintJob } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { claimCashDrawer, recordCashCheckout, recordDrawerResult } from "./cash-drawer";

const scope = { organizationId: "org", stallId: "stall", actorProfileId: "cashier", requestId: "request" };
const ticket = { id: "first", orderId: "second-order", printerId: "printer", attemptCount: 1,
  reprintOfId: "confirmation-root", isRoutingCopy: true } as PrintJob;

function fixture(groupId: string | null = "group", offline = false) {
  const rows = new Map<string, Prisma.AuditLogCreateManyInput>();
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ paymentId: "payment", groupId, offline, jobId: "first", printerId: "printer" }]),
    payment: { findFirst: vi.fn().mockResolvedValue({ id: "payment", checkoutGroupId: groupId }) },
    auditLog: {
      createMany: vi.fn(async ({ data, skipDuplicates }) => {
        expect(skipDuplicates).toBe(true);
        if (rows.has(data.id)) return { count: 0 };
        rows.set(data.id, data);
        return { count: 1 };
      }),
      findFirst: vi.fn(async ({ where }) => {
        const row = rows.get(where.id);
        return row && row.action === where.action && row.stallId === where.stallId
          && row.organizationId === where.organizationId && row.actorProfileId === where.actorProfileId ? row : null;
      }),
    },
  };
  return { tx: tx as unknown as Prisma.TransactionClient, rows, mocks: tx };
}

describe("cash drawer audit milestones", () => {
  it.each([null, "group"])("accepts one claim and one outcome for checkout %s", async group => {
    const { tx, rows } = fixture(group);
    const orders = group ? ["one", "second-order"] : ["second-order"];
    await recordCashCheckout(tx, scope, orders);
    await recordCashCheckout(tx, scope, orders);
    expect(rows.size).toBe(1);
    expect([...rows.values()][0].entityId).toBe(group ?? "payment");
    const winners = (await Promise.all([1, 2].map(() => claimCashDrawer(tx, scope, ticket, ticket.orderId)))).filter(Boolean);
    expect(winners).toHaveLength(1);
    const id = winners[0]!;
    expect(rows.get(id)?.action).toBe("CASH_DRAWER_UNKNOWN");
    expect(await recordDrawerResult(tx, { ...scope, stallId: "other" }, id, "OPENED")).toBe(false);
    expect(await recordDrawerResult(tx, scope, id, "UNKNOWN")).toBe(true);
    expect(await recordDrawerResult(tx, scope, id, "OPENED")).toBe(false);
    expect(await claimCashDrawer(tx, scope, ticket, ticket.orderId)).toBeUndefined();
    expect(rows.size).toBe(3);
  });

  it("never borrows another ticket, retry, printer, actor, checkout or reprint", async () => {
    const { tx, rows, mocks } = fixture();
    await recordCashCheckout(tx, scope, ["one", ticket.orderId]);
    for (const change of [{ id: "old" }, { id: "later" }, { attemptCount: 2 }, { printerId: "other" },
      { isRoutingCopy: false }, { offlinePrintJobId: "offline" }, { orderId: "another" }]) {
      expect(await claimCashDrawer(tx, scope, { ...ticket, ...change }, ticket.orderId)).toBeUndefined();
    }
    expect(await claimCashDrawer(tx, { ...scope, actorProfileId: "other" }, ticket, ticket.orderId)).toBeUndefined();
    mocks.payment.findFirst.mockResolvedValueOnce(null);
    expect(await claimCashDrawer(tx, scope, ticket, ticket.orderId)).toBeUndefined();
    mocks.payment.findFirst.mockResolvedValueOnce({ id: "new", checkoutGroupId: "new-group" });
    expect(await claimCashDrawer(tx, scope, ticket, ticket.orderId)).toBeUndefined();
    expect([...rows.values()].map(row => row.action)).toEqual(["CASH_DRAWER_PENDING_MANUAL"]);
  });

  it("leaves offline cash unbound even if a job exists", async () => {
    const { tx, rows } = fixture(null, true);
    await recordCashCheckout(tx, scope, [ticket.orderId]);
    expect(await claimCashDrawer(tx, scope, ticket, ticket.orderId)).toBeUndefined();
    expect([...rows.values()][0].afterJson).toMatchObject({ reason: "OFFLINE", jobId: null });
  });
});
