import { describe, expect, it, vi } from "vitest";
import { prepareInvoiceCheckoutPreference, savePublicInvoiceCheckoutPreference } from "./checkout-preference-service";

const upsert = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: {
  billingFeatureFlag: { findMany: async () => [
    "EINVOICE_PLATFORM_ENABLED", "EINVOICE_CHECKOUT_UI_ENABLED", "EINVOICE_CARRIER_ENABLED",
  ].map(code => ({ code, isEnabled: true })) },
  stall: { findUnique: async () => ({ organizationId: "org", organization: {
    invoiceProviderConnections: [{ capabilitiesJson: { mobileBarcode: true, b2bIssue: true } }],
    invoicePolicyVersions: [{ carrierSupport: true }],
  } }) },
  invoiceProviderConnection: { findFirst: async () => ({ id: "connection", provider: "ECPAY" }) },
  order: { findUnique: async () => ({ id: "order", organizationId: "org", stallId: "stall" }) },
  invoiceCheckoutPreference: { upsert },
} }));

describe("shared invoice checkout preferences", () => {
  const scope = { organizationId: "org", stallId: "stall", correlationId: "test" };

  it("prepares an encrypted POS carrier without independently writing the preference", async () => {
    const buyer = { buyerType: "MOBILE_BARCODE" as const, carrierValue: "/ABC1234" };
    const data = await prepareInvoiceCheckoutPreference({ ...scope, buyer });
    expect(data.carrierValueEncrypted).toMatch(/^v1\./);
    expect(JSON.stringify(data)).not.toContain(buyer.carrierValue);
    expect(upsert).not.toHaveBeenCalled();
  });

  it("rejects an unavailable buyer type", async () => {
    await expect(prepareInvoiceCheckoutPreference({ ...scope, buyer: { buyerType: "PAPER" } }))
      .rejects.toMatchObject({ code: "EINVOICE_CHECKOUT_OPTION_DISABLED" });
  });

  it("keeps the QR upsert scoped and masks the tax ID in its snapshot", async () => {
    const buyer = { buyerType: "BUSINESS" as const, buyerName: "測試公司", buyerTaxId: "12345678" };
    await savePublicInvoiceCheckoutPreference({ orderId: "order", correlationId: "test", buyer });
    expect(upsert).toHaveBeenCalledWith({
      where: { orderId_organizationId: { organizationId: "org", orderId: "order" } },
      create: expect.objectContaining({ ...buyer, orderId: "order", organizationId: "org", stallId: "stall" }),
      update: expect.objectContaining({
        ...buyer, selectionSnapshotJson: expect.objectContaining({ buyerTaxId: "••••5678" }),
      }),
    });
  });
});
