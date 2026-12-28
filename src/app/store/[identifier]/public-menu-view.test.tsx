import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PublicMenu, PublicMenuProduct } from "@/lib/public-menu-types";
import { PublicMenuView } from "./public-menu-view";

function product(id: string, category: string, group: string | null = null): PublicMenuProduct {
  return {
    id,
    name: category + "商品",
    description: "",
    price: 100,
    kind: "SINGLE",
    category,
    group,
    rank: null,
    isBestSeller: false,
    isSoldOut: false,
    isOrderDiscountEligible: true,
    imageUrl: null,
    translations: [],
    noteGroups: [],
    bundleChoiceGroups: [],
  };
}

describe("PublicMenuView category navigation", () => {
  it("keeps the horizontally scrollable category row sticky and offsets anchors", () => {
    const menu: PublicMenu = {
      orderingMode: "DEFAULT",
      preorderSlots: [],
      lotteryEnabled: false,
      stall: {
        name: "測試攤位",
        slug: "demo",
        coverImageUrl: "https://example.test/banner.webp",
        coverImagePositionX: 42,
        coverImagePositionY: 68,
        coverImageZoom: 125,
        location: "台中市",
        address: "台中市西區測試路 1 號",
        locationGuideImageUrl: "/api/assets/product-images/demo/stall-location-guides/guide.webp",
        currency: "TWD",
        timezone: "Asia/Taipei",
        fulfillmentType: "TAKEOUT",
        table: null,
      },
      products: [product("product-1", "主餐"), product("product-2", "飲料")],
      supportedLocales: ["zh-TW"],
      estimatedWaitMinutes: 0,
      estimatedWaitMinMinutes: 0,
      estimatedWaitMaxMinutes: 0,
      waitAcknowledgmentThresholdMinutes: null,
      requiresWaitAcknowledgment: false,
      lastTableOrderAt: null,
      limits: {
        maxItemQuantity: 100,
        maxUniqueProducts: 100,
        maxTotalQuantity: 100,
        maxNoteLength: 1000,
      },
    };

    const html = renderToStaticMarkup(<PublicMenuView identifier="demo" menu={menu} locale="zh-TW" />);

    expect(html).toContain('data-testid="public-menu-category-navigation"');
    expect(html).toContain("position:sticky");
    expect(html).toContain("top:var(--storefront-mode-nav-height, 7rem)");
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("scroll-margin-top:calc(var(--storefront-mode-nav-height, 7rem) + 5rem)");
    expect(html).toContain('data-testid="public-menu-cover-image"');
    expect(html).toContain("absolute inset-0 -z-10");
    expect(html).toContain("object-position:42% 68%");
    expect(html).toContain("transform:scale(1.25)");
    expect(html).not.toContain("aspect-[3/1]");
    expect(html).toContain("查看地圖與店面指引");
  });

  it("renders named product groups in the supplied catalog order", () => {
    const menu: PublicMenu = {
      orderingMode: "DEFAULT",
      preorderSlots: [],
      lotteryEnabled: false,
      stall: {
        name: "測試攤位",
        slug: "demo",
        location: "台中市",
        currency: "TWD",
        timezone: "Asia/Taipei",
        fulfillmentType: "TAKEOUT",
        table: null,
      },
      products: [
        product("product-1", "主餐", "熱食"),
        product("product-2", "主餐", "冷食"),
      ],
      supportedLocales: ["zh-TW"],
      estimatedWaitMinutes: 0,
      estimatedWaitMinMinutes: 0,
      estimatedWaitMaxMinutes: 0,
      waitAcknowledgmentThresholdMinutes: null,
      requiresWaitAcknowledgment: false,
      lastTableOrderAt: null,
      limits: {
        maxItemQuantity: 100,
        maxUniqueProducts: 100,
        maxTotalQuantity: 100,
        maxNoteLength: 1000,
      },
    };

    const html = renderToStaticMarkup(<PublicMenuView identifier="demo" menu={menu} locale="zh-TW" />);

    expect(html.indexOf("熱食")).toBeLessThan(html.indexOf("冷食"));
  });

  it("renders translated categories and product groups without Chinese taxonomy fallback", () => {
    const translatedProduct = product("product-1", "湯河粉", "牛肉湯底");
    translatedProduct.kind = "BUNDLE";
    translatedProduct.bundleChoiceGroups = [{
      id: "side", name: "必選配餐", minSelections: 1, maxSelections: 1, sortOrder: 0,
      options: [{
        id: "egg", componentProductId: "egg-product", componentProductName: "荷包蛋",
        translations: [{ locale: "vi", name: "Trứng ốp la" }],
        quantity: 2, priceDelta: 0, sortOrder: 0,
      }],
    }];
    translatedProduct.categoryTranslations = [{ locale: "vi", name: "Phở nước" }];
    translatedProduct.groupTranslations = [{ locale: "vi", name: "Nước dùng bò" }];
    translatedProduct.translations = [{ locale: "vi", name: "Phở bò", description: "" }];
    const menu: PublicMenu = {
      orderingMode: "DEFAULT",
      preorderSlots: [],
      lotteryEnabled: false,
      stall: {
        name: "Demo Stall",
        slug: "demo",
        location: "Taichung",
        currency: "TWD",
        timezone: "Asia/Taipei",
        fulfillmentType: "TAKEOUT",
        table: null,
      },
      products: [translatedProduct],
      supportedLocales: ["zh-TW", "vi"],
      estimatedWaitMinutes: 0,
      estimatedWaitMinMinutes: 0,
      estimatedWaitMaxMinutes: 0,
      waitAcknowledgmentThresholdMinutes: null,
      requiresWaitAcknowledgment: false,
      lastTableOrderAt: null,
      limits: {
        maxItemQuantity: 100,
        maxUniqueProducts: 100,
        maxTotalQuantity: 100,
        maxNoteLength: 1000,
      },
    };

    const html = renderToStaticMarkup(<PublicMenuView identifier="demo" menu={menu} locale="vi" />);

    expect(html).toContain("Combo 1 (1): Trứng ốp la × 2");
    expect(html).not.toContain("必選配餐");
    expect(html).not.toContain("荷包蛋");
    expect(html).toContain("Phở nước");
    expect(html).toContain("Nước dùng bò");
    expect(html).toContain("Phở bò");
    expect(html).not.toContain(">湯河粉<");
    expect(html).not.toContain(">牛肉湯底<");
  });

  it.each(["en", "ja", "ko", "vi", "th"] as const)(
    "falls back to source labels only for missing or whitespace translations in %s",
    (locale) => {
      const partial = product("partial", "來源分類", "來源群組");
      partial.name = "來源品名";
      partial.description = "來源說明";
      partial.kind = "BUNDLE";
      partial.translations = [{ locale, name: "   ", description: "\t " }];
      partial.categoryTranslations = [{ locale, name: "  " }];
      partial.groupTranslations = [{ locale, name: "\t " }];
      partial.noteGroups = [{
        id: "note", name: "來源註記", selectionMode: "SINGLE", isRequired: false,
        minSelections: 0, maxSelections: 1, sortOrder: 0,
        translations: [{ locale, name: "  " }],
        options: [{ id: "option", name: "來源加購", priceDelta: 15, sortOrder: 0,
          translations: [{ locale, name: "   " }] }],
      }];
      partial.bundleChoiceGroups = [{
        id: "side", name: "來源套餐組", minSelections: 1, maxSelections: 1, sortOrder: 0,
        options: [{ id: "egg", componentProductId: "egg-product", componentProductName: "來源配菜",
          quantity: 2, priceDelta: 0, sortOrder: 0, translations: [{ locale, name: "  " }] }],
      }];
      const translated = product("translated", "來源分類", "來源群組");
      translated.translations = [{ locale, name: "Existing translated item", description: "" }];
      const menu: PublicMenu = {
        orderingMode: "DEFAULT", preorderSlots: [], lotteryEnabled: false,
        stall: { name: "Demo", slug: "demo", location: "Taichung", currency: "TWD",
          timezone: "Asia/Taipei", fulfillmentType: "TAKEOUT", table: null },
        products: [partial, translated], supportedLocales: ["zh-TW", locale],
        estimatedWaitMinutes: 0, estimatedWaitMinMinutes: 0, estimatedWaitMaxMinutes: 0,
        waitAcknowledgmentThresholdMinutes: null, requiresWaitAcknowledgment: false,
        lastTableOrderAt: null,
        limits: { maxItemQuantity: 100, maxUniqueProducts: 100, maxTotalQuantity: 100, maxNoteLength: 1000 },
      };
      const html = renderToStaticMarkup(<PublicMenuView identifier="demo" menu={menu} locale={locale} />);
      for (const label of ["來源品名", "來源說明", "來源分類", "來源群組", "來源註記", "來源加購",
        "來源配菜 × 2", "Existing translated item"]) {
        expect(html).toContain(label);
      }
      expect(html).not.toContain("來源套餐組"); // retain the localized numbered heading
    },
  );

  it("keeps sold-out products visible with a grey image and sold-out label", () => {
    const soldOutProduct = product("sold-out", "主餐");
    soldOutProduct.isSoldOut = true;
    soldOutProduct.imageUrl = "https://example.test/sold-out.webp";
    const menu: PublicMenu = {
      orderingMode: "DEFAULT",
      preorderSlots: [],
      lotteryEnabled: false,
      stall: {
        name: "測試攤位",
        slug: "demo",
        location: "台中市",
        currency: "TWD",
        timezone: "Asia/Taipei",
        fulfillmentType: "TAKEOUT",
        table: null,
      },
      products: [soldOutProduct],
      supportedLocales: ["zh-TW"],
      estimatedWaitMinutes: 0,
      estimatedWaitMinMinutes: 0,
      estimatedWaitMaxMinutes: 0,
      waitAcknowledgmentThresholdMinutes: null,
      requiresWaitAcknowledgment: false,
      lastTableOrderAt: null,
      limits: {
        maxItemQuantity: 100,
        maxUniqueProducts: 100,
        maxTotalQuantity: 100,
        maxNoteLength: 1000,
      },
    };

    const html = renderToStaticMarkup(<PublicMenuView identifier="demo" menu={menu} locale="zh-TW" />);

    expect(html).toContain("主餐商品");
    expect(html).toContain("https://example.test/sold-out.webp");
    expect(html).toContain('data-testid="public-menu-sold-out-image"');
    expect(html).toContain('data-testid="public-menu-sold-out-badge"');
    expect(html).toContain("grayscale opacity-45");
    expect(html).toContain("售完");
  });
});
