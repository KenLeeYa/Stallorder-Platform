import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PublicMenu } from "@/lib/public-menu-types";
import { qrOrderMessages, type QrLocale } from "@/lib/qr-order-i18n";
import { supportedCatalogLocales } from "../../supabase/functions/_shared/catalog-locale-completeness";
import { useQrOrderFlowController } from "./qr-order-flow-controller";

function menu(locale: QrLocale, enabled: string[]): PublicMenu {
  return {
    orderingMode: "DEFAULT", preorderSlots: [], lotteryEnabled: false,
    stall: { name: "Synthetic stall", slug: "demo", location: "Taichung", currency: "TWD",
      timezone: "Asia/Taipei", fulfillmentType: "TAKEOUT", table: null },
    supportedLocales: supportedCatalogLocales(enabled),
    products: [{
      id: "meal", name: "來源商品", description: "來源說明", price: 120, kind: "BUNDLE",
      category: "來源分類", group: "來源群組", rank: null, isBestSeller: false,
      isSoldOut: false, isOrderDiscountEligible: true, imageUrl: null,
      translations: [{ locale, name: "   ", description: " " }],
      categoryTranslations: [{ locale, name: "" }],
      groupTranslations: [{ locale, name: " " }],
      noteGroups: [{ id: "note", name: "來源註記", selectionMode: "SINGLE", isRequired: false,
        minSelections: 0, maxSelections: 1, sortOrder: 0,
        translations: [{ locale, name: " " }],
        options: [{ id: "option", name: "來源選項", priceDelta: 10, sortOrder: 0,
          translations: [{ locale, name: " " }] }] }],
      bundleChoiceGroups: [{ id: "side", name: "來源配餐組", minSelections: 1, maxSelections: 1, sortOrder: 0,
        options: [{ id: "egg", componentProductId: "egg-product", componentProductName: "來源配菜",
          translations: [{ locale, name: " " }], quantity: 2, priceDelta: 0, sortOrder: 0 }] }],
    }, {
      id: "translated", name: "已翻譯商品", description: "已翻譯說明", price: 90,
      kind: "SINGLE", category: "來源分類", rank: null, isBestSeller: false, isSoldOut: false,
      isOrderDiscountEligible: true, imageUrl: null,
      translations: [{ locale, name: "Translated product", description: "" }],
      noteGroups: [], bundleChoiceGroups: [],
    }],
    estimatedWaitMinutes: 0, estimatedWaitMinMinutes: 0, estimatedWaitMaxMinutes: 0,
    waitAcknowledgmentThresholdMinutes: null, requiresWaitAcknowledgment: false,
    lastTableOrderAt: null,
    limits: { maxItemQuantity: 100, maxUniqueProducts: 100, maxTotalQuantity: 100, maxNoteLength: 1000 },
  };
}

// SSR invokes the actual controller with a synthetic public menu; browser effects do not run.
function ControllerProbe({ locale, initialMenu }: { locale: QrLocale; initialMenu: PublicMenu }) {
  const controller = useQrOrderFlowController({ qrToken: "synthetic", initialMenu, initialUiLocale: locale });
  const [partial, translated] = initialMenu.products;
  const note = partial.noteGroups[0];
  const labels = [
    controller.locale, controller.catalogLocale, controller.availableLocales.join(","),
    controller.copy.categoryNavigation,
    controller.localizedProduct(partial).name, controller.localizedProduct(partial).description,
    controller.localizedCategory(partial.category), controller.localizedProductGroup(partial),
    controller.localizedGroupName(note), controller.localizedOptionName(note.options[0]),
    controller.bundleChoiceLabel(partial.bundleChoiceGroups[0].options[0]),
    controller.localizedProduct(translated).name, controller.localizedProduct(translated).description,
  ];
  return <ul>{labels.map((label, index) => <li key={index}>{label}</li>)}</ul>;
}

describe("QR order controller locale and catalog fallback", () => {
  it.each(["en", "ja", "ko", "vi", "th"] as const)(
    "renders %s UI and available translations while preserving each missing source label",
    (locale) => {
      const html = renderToStaticMarkup(<ControllerProbe locale={locale} initialMenu={menu(locale, [locale])} />);
      expect(html).toContain(`<li>${locale}</li><li>${locale}</li><li>zh-TW,${locale}</li>`);
      for (const label of ["來源商品", "來源說明", "來源分類", "來源群組", "來源註記",
        "來源選項", "來源配菜 × 2", "Translated product", "已翻譯說明", qrOrderMessages[locale].categoryNavigation]) {
        expect(html).toContain(label);
      }
    },
  );

  it("does not expose a saved or requested locale after the stall disables it", () => {
    const html = renderToStaticMarkup(<ControllerProbe locale="vi" initialMenu={menu("vi", ["en"])} />);
    expect(html).toContain("<li>zh-TW</li><li>zh-TW</li><li>zh-TW,en</li>");
    expect(html).toContain("已翻譯商品");
    expect(html).not.toContain("Translated product");
  });
});
