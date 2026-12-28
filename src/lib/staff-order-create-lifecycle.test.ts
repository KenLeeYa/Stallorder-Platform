import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const orderFindFirst = vi.fn();
  const orderCreate = vi.fn();
  const orderUpdate = vi.fn();
  const queryRaw = vi.fn();
  const stallOrderingSettingsFindUnique = vi.fn();
  const stallProductFindMany = vi.fn();
  const stallOrderCounterUpsert = vi.fn();
  const transaction = {
    $queryRaw: queryRaw,
    auditLog: { createMany: vi.fn() },
    stallOrderingSettings: { findUnique: stallOrderingSettingsFindUnique },
    stallProduct: { findMany: stallProductFindMany },
    diningTable: { findFirst: vi.fn() },
    stallOrderCounter: { upsert: stallOrderCounterUpsert },
    order: { create: orderCreate, update: orderUpdate },
  };
  return {
    orderFindFirst,
    orderCreate,
    orderUpdate,
    queryRaw,
    stallOrderingSettingsFindUnique,
    stallProductFindMany,
    stallOrderCounterUpsert,
    transaction,
    prepareInvoice: vi.fn(),
    calculateCapacitySnapshot: vi.fn(),
    requireOpenCashShift: vi.fn(),
    resolveStaffCheckout: vi.fn(),
    prisma: {
      order: { findFirst: orderFindFirst },
      stallOrderingSettings: { findUnique: stallOrderingSettingsFindUnique },
      stallProduct: { findMany: stallProductFindMany },
      diningTable: { findFirst: vi.fn() },
      $transaction: vi.fn(async (operation: (client: typeof transaction) => unknown) => operation(transaction)),
    },
  };
});

vi.mock("@/server/e-invoice/checkout-preference-service", () => ({
  prepareInvoiceCheckoutPreference: mocks.prepareInvoice,
}));
vi.mock("@/lib/prisma", () => ({ prisma: mocks.prisma }));
vi.mock("@/lib/capacity", () => ({
  calculateCapacitySnapshot: mocks.calculateCapacitySnapshot,
}));
vi.mock("@/lib/cash-shifts", () => ({
  CashShiftOperationError: class CashShiftOperationError extends Error {
    code = "ACTIVE_SHIFT_REQUIRED";
  },
  requireOpenCashShift: mocks.requireOpenCashShift,
}));
vi.mock("@/lib/staff-checkout", () => ({
  resolveStaffCheckout: mocks.resolveStaffCheckout,
}));
vi.mock("@/lib/security", () => ({
  createOpaqueToken: () => "opaque-token",
  hashToken: () => "a".repeat(64),
}));

import { createStaffOrderSchema } from "./staff-order-contract";
import { createStaffOrder } from "./staff-order-create";

const organizationId = "10000000-0000-4000-8000-000000000001";
const stallId = "20000000-0000-4000-8000-000000000001";
const productId = "30000000-0000-4000-8000-000000000001";

const payNow: Parameters<typeof createStaffOrder>[0] = {
  organizationId, stallId, actorProfileId: "staff", actorRoles: ["STAFF"],
  request: {
    idempotencyKey: "key", customerName: "", customerPhone: "", customerNote: "",
    fulfillmentType: "TAKEOUT", requestedFulfillmentAt: null, paymentTiming: "PAY_NOW",
    items: [{ productId, quantity: 1, note: "", noteOptionIds: [], bundleChoiceIds: [] }],
  },
};

describe("staff order persistence lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.orderFindFirst.mockResolvedValue(null);
    mocks.stallOrderingSettingsFindUnique.mockResolvedValue({
      unconfirmedOrderTimeoutSeconds: 300,
      dineInEnabled: true,
      staffDeliveryEnabled: true,
      maxItemQuantity: 10,
      maxUniqueProducts: 10,
      maxTotalQuantity: 20,
      maxNoteLength: 200,
    });
    mocks.stallProductFindMany.mockResolvedValue([{
      productId,
      priceOverride: null,
      product: {
        organizationId,
        name: "冬瓜茶",
        defaultPrice: 35,
        kind: "SINGLE",
        isOrderDiscountEligible: true,
        bundleChoiceGroups: [],
        noteGroupAssignments: [],
      },
    }]);
    mocks.calculateCapacitySnapshot.mockResolvedValue({ quoteMaxMinutes: 10 });
    mocks.stallOrderCounterUpsert.mockResolvedValue({ nextValue: 2 });
    mocks.queryRaw.mockReset()
      .mockResolvedValueOnce([{ business_date: new Date("2026-08-22T00:00:00.000Z") }])
      .mockResolvedValueOnce([{ paymentId: "payment", jobId: null, printerId: null, groupId: null, offline: false }])
      .mockResolvedValueOnce([]);
    mocks.orderCreate.mockResolvedValue({ id: "order-1", status: "WAITING_CONFIRMATION" });
    mocks.orderUpdate.mockResolvedValue({ id: "order-1", status: "CONFIRMED" });
  });

  it("prices once in the transaction and writes cash before confirming paid", async () => {
    mocks.resolveStaffCheckout.mockResolvedValueOnce({ method: "CASH", total: 35, cashReceived: 50, changeAmount: 15 });
    mocks.requireOpenCashShift.mockResolvedValueOnce("shift");
    await createStaffOrder(payNow);
    expect(mocks.transaction.auditLog.createMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ entityId: "payment", action: "CASH_DRAWER_PENDING_MANUAL",
        afterJson: expect.objectContaining({ reason: "NO_AUTO_TICKET", jobId: null }) }),
    }));
    expect(mocks.stallProductFindMany).toHaveBeenCalledTimes(1);
    expect(mocks.resolveStaffCheckout).toHaveBeenCalledWith(expect.objectContaining({
      subtotals: [35], discountEligibleSubtotals: [35],
    }), mocks.transaction);
    expect(mocks.orderCreate.mock.calls[0][0].data).toMatchObject({
      paymentStatus: "UNPAID", payment: { create: {
        amount: 35, status: "PAID", cashShiftId: "shift", cashReceived: 50, changeAmount: 15,
      } },
    });
    expect(mocks.orderUpdate.mock.calls[0][0].select).toMatchObject({ orderNo: false, source: false });
    expect(mocks.orderUpdate.mock.calls[0][0].data).toMatchObject({
      status: "CONFIRMED", paymentStatus: "PAID", paidAt: expect.any(Date),
    });
  });

  it("does not report a successful payment when confirmation fails", async () => {
    mocks.resolveStaffCheckout.mockResolvedValueOnce({ method: "CASH", total: 35 });
    mocks.requireOpenCashShift.mockResolvedValueOnce("shift");
    mocks.orderUpdate.mockRejectedValueOnce(new Error("CONFIRM_FAILED"));
    await expect(createStaffOrder(payNow)).rejects.toThrow("CONFIRM_FAILED");
    expect(mocks.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: "Serializable" });
    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
  });

  it("replays a committed order without charging or confirming again", async () => {
    const order = { id: "paid-order", paymentStatus: "PAID" };
    mocks.orderFindFirst.mockResolvedValueOnce(order);
    await expect(createStaffOrder(payNow)).resolves.toEqual({ order, idempotent: true });
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
    expect(mocks.resolveStaffCheckout).not.toHaveBeenCalled();
  });

  it("keeps setup test orders waiting and returns the original projection", async () => {
    const result = await createStaffOrder({ ...payNow, creationMode: "SETUP_TEST" });
    expect(result.order.status).toBe("WAITING_CONFIRMATION");
    expect(mocks.orderCreate.mock.calls[0][0].select).toMatchObject({ status: true, items: expect.any(Object) });
    expect(mocks.orderUpdate).not.toHaveBeenCalled();
    expect(mocks.resolveStaffCheckout).not.toHaveBeenCalled();
  });

  it("never inserts an order when payment fails", async () => {
    mocks.resolveStaffCheckout.mockRejectedValueOnce(new Error("INSUFFICIENT_CASH"));
    await expect(createStaffOrder(payNow)).rejects.toThrow("INSUFFICIENT_CASH");
    expect(mocks.orderCreate).not.toHaveBeenCalled();
    expect(mocks.orderUpdate).not.toHaveBeenCalled();
  });
  it.each([
    { buyerType: "MOBILE_BARCODE", carrierValue: "/ABC1234" },
    { buyerType: "BUSINESS", buyerTaxId: "12345678", buyerName: "測試公司" },
  ])("creates the order and validated $buyerType preference together", async (invoiceBuyer) => {
    const request = createStaffOrderSchema.parse({
      idempotencyKey: "50000000-0000-4000-8000-000000000001",
      fulfillmentType: "TAKEOUT", paymentTiming: "PAY_NOW", checkout: {}, invoiceBuyer,
      items: [{ productId, quantity: 1 }],
    });
    mocks.resolveStaffCheckout.mockResolvedValue({ method: "OTHER", total: 35 });
    const preference = { buyerType: invoiceBuyer.buyerType, selectionSnapshotJson: {} };
    mocks.prepareInvoice.mockResolvedValue(preference);
    const input = { organizationId, stallId, actorProfileId: "staff", actorRoles: ["STAFF"] as const, request };
    await createStaffOrder(input);
    expect(mocks.prepareInvoice).toHaveBeenCalledWith({
      organizationId, stallId, buyer: invoiceBuyer, correlationId: request.idempotencyKey,
    });
    expect(mocks.orderCreate.mock.calls[0][0].data.invoiceCheckoutPreference).toEqual({
      create: { stallId, ...preference },
    });
    mocks.orderFindFirst.mockResolvedValueOnce({ id: "order-1" });
    expect((await createStaffOrder(input)).idempotent).toBe(true);
    expect(mocks.prepareInvoice).toHaveBeenCalledOnce();
  });

  it("rejects unavailable invoice options before any order write", async () => {
    mocks.prepareInvoice.mockRejectedValueOnce(new Error("EINVOICE_CHECKOUT_OPTION_DISABLED"));
    await expect(createStaffOrder({
      organizationId, stallId, actorProfileId: "staff", actorRoles: ["STAFF"],
      request: createStaffOrderSchema.parse({
        idempotencyKey: "50000000-0000-4000-8000-000000000001",
        fulfillmentType: "TAKEOUT", paymentTiming: "PAY_LATER",
        invoiceBuyer: { buyerType: "MOBILE_BARCODE", carrierValue: "/ABC1234" },
        items: [{ productId, quantity: 1 }],
      }),
    })).rejects.toThrow("EINVOICE_CHECKOUT_OPTION_DISABLED");
    expect(mocks.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("persists items before confirming a staff order so scoped print rules can match", async () => {
    await createStaffOrder({
      organizationId,
      stallId,
      actorProfileId: "40000000-0000-4000-8000-000000000001",
      actorRoles: ["STAFF"],
      request: {
        idempotencyKey: "50000000-0000-4000-8000-000000000001",
        customerName: "現場顧客",
        customerPhone: "",
        customerNote: "",
        fulfillmentType: "TAKEOUT",
        requestedFulfillmentAt: null,
        paymentTiming: "PAY_LATER",
        items: [{
          productId,
          quantity: 1,
          note: "",
          noteOptionIds: [],
          bundleChoiceIds: [],
        }],
      },
    });

    expect(mocks.stallProductFindMany).toHaveBeenCalledTimes(1);
    expect(mocks.orderCreate.mock.calls[0][0].select).toEqual({ id: true });
    expect(mocks.orderCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        status: "WAITING_CONFIRMATION",
        paymentStatus: "UNPAID",
        confirmedAt: null,
        items: expect.objectContaining({ create: expect.any(Array) }),
      }),
    }));
    expect(mocks.orderUpdate).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "order-1" },
      data: expect.objectContaining({ status: "CONFIRMED" }),
    }));
    expect(mocks.orderCreate.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.orderUpdate.mock.invocationCallOrder[0]!,
    );
  });
});
