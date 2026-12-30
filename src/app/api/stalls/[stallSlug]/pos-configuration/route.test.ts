import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadStaffOrderPosConfiguration } from "@/components/staff-order-board-pos";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  authorize: vi.fn(),
  providers: vi.fn(),
  configuration: vi.fn(),
}));

vi.mock("@/lib/authorization", () => ({ authorizeApiRequest: mocks.authorize }));
vi.mock("@/lib/staff-order-catalog", () => ({ getStaffOrderPageConfiguration: mocks.configuration }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    paymentOption: { findMany: async () => [{ id: "cash" }] },
    discountOption: { findMany: async () => [] },
    paymentProviderConnection: { findMany: mocks.providers },
  },
}));

const fetchRoute: typeof fetch = async (url, init) => GET(
  new Request(new URL(String(url), "https://example.test"), init),
  { params: Promise.resolve({ stallSlug: "demo" }) },
);

describe("POS configuration projection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authorize.mockResolvedValue({
      ok: true, roles: [], stall: { id: "a", organizationId: "org" }, requestId: "test",
    });
    mocks.providers.mockResolvedValue([{ id: "provider" }]);
    mocks.configuration.mockResolvedValue({ modules: {}, catalog: null });
  });

  it.each([true, false])("avoids provider reads for the board with includeCatalog=%s", async (includeCatalog) => {
    const result = await loadStaffOrderPosConfiguration({ stallSlug: "demo", includeCatalog, fetchImpl: fetchRoute });
    expect(result).toEqual({ paymentOptions: [{ id: "cash" }], discountOptions: [], modules: {}, catalog: null });
    expect(mocks.configuration).toHaveBeenCalledWith("a", "org", false);
    expect(mocks.providers).not.toHaveBeenCalled();
  });

  it("preserves provider methods for existing callers", async () => {
    const response = await fetchRoute("/api/stalls/demo/pos-configuration");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({ providerPaymentMethods: [{ id: "provider" }] });
  });

  it("rejects an unauthorized board before loading configuration", async () => {
    mocks.authorize.mockResolvedValueOnce({ ok: false, response: Response.json({ error: "denied" }, { status: 403 }) });
    await expect(loadStaffOrderPosConfiguration({ stallSlug: "demo", fetchImpl: fetchRoute })).rejects.toThrow("denied");
    expect(mocks.configuration).not.toHaveBeenCalled();
    expect(mocks.providers).not.toHaveBeenCalled();
  });
});
