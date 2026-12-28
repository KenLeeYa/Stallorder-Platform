import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  after: vi.fn(),
  createStaffOrder: vi.fn(), assertLimitAvailable: vi.fn(), recordAuditEvent: vi.fn(), logEvent: vi.fn(),
}));
vi.mock("next/server", async (original) => ({ ...await original<typeof import("next/server")>(), after: mocks.after }));
vi.mock("@/lib/authorization", () => ({ authorizeApiRequest: async () => ({
  ok: true, requestId: "test-request-id", roles: ["STAFF"],
  principal: { user: { id: "staff" } }, stall: { id: "stall", organizationId: "org" },
}) }));
vi.mock("@/lib/csrf", () => ({ validateCsrf: () => true }));
vi.mock("@/lib/audit", () => ({ recordAuditEvent: mocks.recordAuditEvent, logEvent: mocks.logEvent }));
vi.mock("@/lib/security", () => ({ hashClientIp: () => "hash" }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/orders", () => ({ activeOrderStatuses: [], staffOrderSelect: {}, serializeStaffOrder: (order: unknown) => order }));
vi.mock("@/lib/staff-order-create", () => ({ createStaffOrder: mocks.createStaffOrder, StaffOrderCreateError: class extends Error {} }));
vi.mock("@/lib/staff-checkout", () => ({ StaffCheckoutError: class extends Error {} }));
vi.mock("@/lib/discount-approval", () => ({ DiscountApprovalError: class extends Error {} }));
vi.mock("@/server/billing/entitlement-http", () => ({ entitlementErrorResponse: () => null }));
vi.mock("@/server/billing/entitlement-service", () => ({ entitlementService: { assertLimitAvailable: mocks.assertLimitAvailable } }));
import { POST } from "./route";

function input(fields: Record<string, unknown>) {
  return {
    idempotencyKey: "11111111-1111-4111-8111-111111111111",
    paymentTiming: "PAY_LATER", fulfillmentType: "DELIVERY",
    items: [{ productId: "22222222-2222-4222-8222-222222222222", quantity: 1 }],
    customerPhone: "0912345678", deliveryAddress: "測試路1號", ...fields,
  };
}
function post(body: unknown) {
  return POST(new Request("http://localhost/api/stalls/test/orders", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }), { params: Promise.resolve({ stallSlug: "test" }) });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.createStaffOrder.mockResolvedValue({ idempotent: false, order: {
    id: "test-order", fulfillmentType: "DELIVERY", paymentStatus: "UNPAID", items: [], total: 100,
  } });
});
describe("staff delivery POST", () => {
  it.each([
    [{ customerPhone: undefined }, "DELIVERY_PHONE_INVALID"],
    [{ customerPhone: "  " }, "DELIVERY_PHONE_INVALID"],
    [{ customerPhone: "123" }, "DELIVERY_PHONE_INVALID"],
    [{ deliveryAddress: undefined }, "DELIVERY_ADDRESS_INVALID"],
    [{ deliveryAddress: "  " }, "DELIVERY_ADDRESS_INVALID"],
    [{ deliveryAddress: "甲".repeat(301) }, "DELIVERY_ADDRESS_INVALID"],
  ])("rejects invalid contact before billing or order creation %j", async (fields, code) => {
    for (const paymentTiming of ["PAY_NOW", "PAY_LATER"]) {
      for (const requestedFulfillmentAt of [null, "2026-12-24T12:00:00+08:00"]) {
        const response = await post(input({ ...fields, paymentTiming, requestedFulfillmentAt,
          checkout: paymentTiming === "PAY_NOW" ? { cashReceived: 100 } : undefined }));
        expect(response.status).toBe(400);
        expect(response.headers.get("x-request-id")).toBe("test-request-id");
        expect(await response.json()).toMatchObject({ code });
        expect(mocks.logEvent).toHaveBeenLastCalledWith("warn", "STAFF_ORDER_VALIDATION_FAILED", {
          requestId: "test-request-id", stallId: "stall", code,
        });
      }
    }
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.assertLimitAvailable).not.toHaveBeenCalled();
    expect(mocks.createStaffOrder).not.toHaveBeenCalled();
    expect(mocks.recordAuditEvent).not.toHaveBeenCalledWith(expect.objectContaining({ action: "STAFF_ORDER_CREATED" }));
  });

  it("schedules the success audit only after creation", async () => {
    expect((await post(input({}))).status).toBe(201);
    expect(mocks.recordAuditEvent).not.toHaveBeenCalled();
    await mocks.after.mock.calls[0][0]();
    expect(mocks.recordAuditEvent).toHaveBeenCalledWith(expect.objectContaining({
      entityId: "test-order", action: "STAFF_ORDER_CREATED", requestId: "test-request-id",
    }));
  });

  it.each(["PAY_NOW", "PAY_LATER"])("accepts immediate and scheduled delivery %s", async (paymentTiming) => {
    for (const requestedFulfillmentAt of [null, "2026-12-24T12:00:00+08:00"]) {
      const response = await post(input({ paymentTiming, requestedFulfillmentAt,
        customerPhone: " 0912345678 ", deliveryAddress: " 測試路1號 ",
        checkout: paymentTiming === "PAY_NOW" ? { cashReceived: 100 } : undefined }));
      expect(response.status).toBe(201);
      expect(mocks.createStaffOrder).toHaveBeenLastCalledWith(expect.objectContaining({
        request: expect.objectContaining({ paymentTiming, requestedFulfillmentAt,
          customerPhone: "0912345678", deliveryAddress: "測試路1號" }),
      }));
    }
  });
});
