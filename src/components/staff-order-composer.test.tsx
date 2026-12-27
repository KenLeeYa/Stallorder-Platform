import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MessageTestProvider } from "@/test/message-test-provider";
import { StaffOrderComposer } from "@/components/staff-order-composer";

const composerSource = readFileSync(
  fileURLToPath(new URL("./staff-order-composer.tsx", import.meta.url)),
  "utf8",
).replace(/\r\n/g, "\n");

describe("StaffOrderComposer mobile toolbar", () => {
  it("confirms draft deletion and only asks to replace a populated cart", () => {
    expect(composerSource).not.toContain("window.confirm");
    expect(composerSource).toContain('confirmation={hasCurrentInput ? t("composer.draft.replaceConfirm") : undefined}');
    expect(composerSource).toContain('confirmation={t("composer.draft.deleteConfirm", { label: draft.label })}');
  });

  it("shows a centered required-selection prompt for 1.5 seconds", () => {
    expect(composerSource).toContain("showActionPrompt(t(\"composer.requiredNotes\"");
    expect(composerSource).toContain("}, 1_500)");
    expect(composerSource).toContain('data-testid="staff-action-prompt"');
    expect(composerSource).toContain("border-2 border-red-600");
  });

  it("uses a separate cart confirmation step before checkout at every viewport", () => {
    const html = renderToStaticMarkup(
      <MessageTestProvider initialLocale="zh-TW">
        <StaffOrderComposer
          stall={{
            id: "11111111-1111-4111-8111-111111111111",
            organizationId: "22222222-2222-4222-8222-222222222222",
            slug: "demo",
            currency: "TWD",
            timezone: "Asia/Taipei",
          }}
          catalog={{ invoiceCheckout: { enabled: true, testOnly: true, choices: { cloud: false, mobileBarcode: true, memberCarrier: false, business: true, donation: false, paper: false } }, products: [], tables: [], fulfillmentSlots: [], limits: { maxItemQuantity: 100, maxUniqueProducts: 100, maxTotalQuantity: 100, maxNoteLength: 1000 } }}
          account={{ role: "STAFF" }}
          modules={{ dineIn: true, delivery: true, print: false, payment: true, discount: false, discountApprovalThresholdBps: 8000 }}
          paymentOptions={[{ id: "cash", name: "現金", kind: "CASH" }]}
          discountOptions={[]}
          onCreated={() => undefined}
          onClose={() => undefined}
        />
      </MessageTestProvider>,
    );

    expect(html).toContain("電子發票");
    expect(html).toContain('data-testid="staff-tablet-confirm-order"');
    expect(html).toContain('data-testid="staff-order-checkout-controls"');
    expect(html).toContain('data-testid="staff-checkout-back-icon"');
    expect(html).toContain('data-testid="staff-checkout-note-button"');
    expect(html).toContain('data-testid="staff-checkout-payment-row"');
    expect(html).toContain("確認訂單並前往結帳");
    expect(html).toContain("inline-flex min-h-12");
    expect(html).toContain('data-testid="staff-order-checkout-controls" class="hidden pb-4 pr-1"');
    expect(html).toContain("sticky bottom-0");
    expect(html).not.toContain("hidden lg:block");
    expect(html).not.toContain("剛好");
  });

  it("keeps all five mobile actions in one icon-only row and hides explanatory copy", () => {
    const html = renderToStaticMarkup(
      <MessageTestProvider initialLocale="zh-TW">
        <StaffOrderComposer
          stall={{
            id: "11111111-1111-4111-8111-111111111111",
            organizationId: "22222222-2222-4222-8222-222222222222",
            slug: "demo",
            currency: "TWD",
            timezone: "Asia/Taipei",
          }}
          catalog={{
            products: [],
            tables: [],
            fulfillmentSlots: [],
            limits: {
              maxItemQuantity: 100,
              maxUniqueProducts: 100,
              maxTotalQuantity: 100,
              maxNoteLength: 1000,
            },
          }}
          account={{ role: "STAFF" }}
          modules={{
            dineIn: true,
            delivery: true,
            print: false,
            payment: false,
            discount: false,
            discountApprovalThresholdBps: 8000,
          }}
          paymentOptions={[]}
          discountOptions={[]}
          onCreated={() => undefined}
          onClose={() => undefined}
        />
      </MessageTestProvider>,
    );

    expect(html).toContain('data-testid="staff-composer-mobile-toolbar"');
    expect(html).toContain("grid-cols-5");
    expect(html).toContain('data-testid="staff-save-draft"');
    expect(html).toContain('data-testid="staff-open-drafts"');
    expect(html).toContain('data-testid="staff-order-menu-tab"');
    expect(html).toContain('data-testid="staff-order-cart-tab"');
    expect(html).toContain('class="mt-1 hidden text-sm text-stone-600 lg:block"');
    expect(html).toContain('class="hidden border-t border-stone-100 pt-3 md:block"');
    expect(html).toContain("sr-only md:not-sr-only");
  });

  it("renders one localized group navigation item without a duplicate category item", () => {
    const html = renderToStaticMarkup(
      <MessageTestProvider initialLocale="vi">
        <StaffOrderComposer
          stall={{
            id: "11111111-1111-4111-8111-111111111111",
            organizationId: "22222222-2222-4222-8222-222222222222",
            slug: "demo",
            currency: "TWD",
            timezone: "Asia/Taipei",
          }}
          catalog={{
            products: [{
              id: "33333333-3333-4333-8333-333333333333",
              name: "牛肉湯河粉",
              description: "",
              translations: [{ locale: "vi", name: "Phở bò", description: "" }],
              category: "湯河粉",
              categoryTranslations: [{ locale: "vi", name: "Phở nước" }],
              group: "經典湯粉",
              groupTranslations: [{ locale: "vi", name: "Phở cổ điển" }],
              price: 150,
              imageUrl: null,
              isOrderDiscountEligible: true,
              noteGroups: [],
              bundleChoiceGroups: [],
            }],
            tables: [],
            fulfillmentSlots: [],
            limits: {
              maxItemQuantity: 100,
              maxUniqueProducts: 100,
              maxTotalQuantity: 100,
              maxNoteLength: 1000,
            },
          }}
          account={{ role: "STAFF" }}
          modules={{
            dineIn: true,
            delivery: true,
            print: false,
            payment: false,
            discount: false,
            discountApprovalThresholdBps: 8000,
          }}
          paymentOptions={[]}
          discountOptions={[]}
          onCreated={() => undefined}
          onClose={() => undefined}
        />
      </MessageTestProvider>,
    );

    expect(html.match(/href="#staff-catalog-section-/g)).toHaveLength(1);
    expect(html).toContain('data-testid="staff-group-navigation"');
    expect(html).not.toContain('data-testid="staff-category-navigation"');
    expect(html).toContain("Phở cổ điển");
    expect(html).toContain("Phở bò");
    expect(html).not.toContain(">湯河粉<");
    expect(html).not.toContain(">牛肉湯河粉<");
  });

  it("moves configurable products into a touch-friendly hierarchical dialog", () => {
    expect(composerSource).toContain('data-testid="staff-product-configurator"');
    expect(composerSource).toContain('data-testid="staff-open-product-configurator"');
    expect(composerSource).toContain('data-testid="staff-configurator-option"');
    expect(composerSource).toContain("min-h-14");
    expect(composerSource).toContain("sticky bottom-0");
    expect(composerSource).not.toContain('name={`staff-note-${product.id}-${group.id}`}');
    expect(composerSource).not.toContain('name={`staff-bundle-${product.id}-${group.id}`}');
  });
});
