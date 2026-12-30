import { createRef, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { localizedBundleChoiceLabel } from "@/lib/product-bundle-selection";
import { qrOrderMessages } from "@/lib/qr-order-i18n";
import { QrOrderMenu } from "./qr-order-menu";

type MenuProps = ComponentProps<typeof QrOrderMenu>;

const product = {
  id: "meal",
  name: "招牌餐",
  description: "每日現做",
  price: 120,
  kind: "SINGLE" as const,
  category: "main",
  rank: 1,
  isBestSeller: true,
  isSoldOut: false,
  isOrderDiscountEligible: false,
  imageUrl: null,
  translations: [],
  noteGroups: [{
    id: "spice",
    name: "辣度",
    selectionMode: "SINGLE" as const,
    isRequired: true,
    minSelections: 1,
    maxSelections: 1,
    sortOrder: 0,
    translations: [],
    options: [{
      id: "mild",
      name: "小辣",
      priceDelta: 10,
      sortOrder: 0,
      translations: [],
    }],
  }],
  bundleChoiceGroups: [{
    id: "side",
    name: "配菜",
    minSelections: 0,
    maxSelections: 1,
    sortOrder: 0,
    options: [{
      id: "egg",
      componentProductId: "egg-product",
      componentProductName: "荷包蛋",
      quantity: 1,
      priceDelta: 15,
      sortOrder: 0,
    }],
  }],
};

const baseProps: MenuProps = {
  categories: ["main"],
  visibleProducts: [product],
  activeOrderingMode: "DEFAULT",
  scheduledPickupAt: "",
  currency: "TWD",
  locale: "zh-TW",
  copy: qrOrderMessages["zh-TW"],
  orderingEnabled: true,
  cartLines: [{
    id: "line-meal",
    productId: product.id,
    quantity: 2,
    note: "",
    noteOptionIds: ["mild"],
    bundleChoiceIds: [],
  }],
  productDrafts: {},
  editingLineIds: {},
  configuringProductId: null,
  sessionExpiryDialogOpen: false,
  configurationRef: createRef<HTMLElement>(),
  localizedCategory: (category) => category === "main" ? "主餐" : category,
  localizedProductGroup: (item) => item.group ?? "",
  localizedProduct: (item) => ({ name: item.name, description: item.description }),
  localizedGroupName: (group) => group.name,
  localizedOptionName: (option) => option.name,
  bundleChoiceLabel: (option) => option.componentProductName,
  onUpdateQuantity: vi.fn(),
  onCancelConfiguration: vi.fn(),
  onSelectNoteOption: vi.fn(),
  onSelectBundleChoice: vi.fn(),
  onAddProduct: vi.fn(),
};

function renderMenu(overrides: Partial<MenuProps> = {}) {
  return renderToStaticMarkup(<QrOrderMenu {...baseProps} {...overrides} />);
}

describe("QrOrderMenu presentation", () => {
  it("groups interleaved items in menu order with one label lookup per category", () => {
    const labels = vi.fn((category: string) => category === "main" ? "主餐" : "飲品");
    const html = renderToStaticMarkup(<QrOrderMenu
      {...baseProps}
      categories={["drink", "main"]}
      visibleProducts={[
        product,
        { ...product, id: "tea", name: "烏龍茶", category: "drink" },
        { ...product, id: "rice", name: "滷肉飯" },
      ]}
      localizedCategory={labels}
    />);
    expect(html).toContain('href="#qr-category-0"');
    expect(html).toContain('id="qr-category-1"');
    expect(html).toMatch(/飲品[\s\S]*烏龍茶[\s\S]*招牌餐[\s\S]*滷肉飯/);
    expect(labels).toHaveBeenCalledTimes(2);
  });

  it("preserves category navigation, product semantics, badges, and compact mobile classes", () => {
    const html = renderMenu();

    expect(html).toContain(`<nav data-testid="qr-category-navigation" aria-label="${baseProps.copy.categoryNavigation}"`);
    expect(html).toContain("position:sticky;top:var(--storefront-mode-nav-height, env(safe-area-inset-top, 0px))");
    expect(html).not.toContain("md:static");
    expect(html).toContain('href="#qr-category-0"');
    expect(html).toContain('id="qr-category-0" style="scroll-margin-top:calc(var(--storefront-mode-nav-height, env(safe-area-inset-top, 0px)) + 5rem)"');
    expect(html).toContain('id="qr-product-meal"');
    expect(html).toContain('data-best-seller-rank="1"');
    expect(html).toContain('data-testid="best-seller-badge"');
    expect(html).toContain('data-testid="discount-ineligible-badge"');
    expect(html).toContain('grid-cols-[56px_minmax(0,1fr)]');
    expect(html).toContain('@min-[26rem]:grid-cols-[80px_minmax(0,1fr)_auto]');
    expect(html).toContain('data-testid="qr-open-product-configurator"');
    expect(html).toContain("min-h-14 min-w-32");
    expect(html).toContain(baseProps.copy.upsellChooseOptions);
    expect(html).toContain(baseProps.copy.cartProductQuantity(2));
  });

  it.each([
    ["en", "Fried egg"], ["ja", "目玉焼き"], ["ko", "달걀 프라이"],
    ["vi", "Trứng ốp la"], ["th", "ไข่ดาว"],
  ] as const)("localizes required set choices in %s", (locale, name) => {
    const group = product.bundleChoiceGroups[0];
    const option = { ...group.options[0], quantity: 2, translations: [{ locale, name }] };
    const html = renderMenu({
      locale,
      copy: qrOrderMessages[locale],
      visibleProducts: [{
        ...product, kind: "BUNDLE", noteGroups: [],
        bundleChoiceGroups: [{ ...group, minSelections: 1, options: [option] }],
      }],
      configuringProductId: product.id,
      productDrafts: { meal: { quantity: 1, noteOptionIds: [], bundleChoiceIds: [] } },
      bundleChoiceLabel: (choice) => localizedBundleChoiceLabel(choice, locale),
    });
    expect(html).toContain(qrOrderMessages[locale].bundleGroup);
    expect(html).toContain("1 *");
    expect(html).toContain(`${name} × 2`);
    expect(html).not.toContain(group.name);
    expect(html).not.toContain(option.componentProductName);
  });

  it("preserves the product configuration dialog contract and required-selection state", () => {
    const html = renderMenu({
      configuringProductId: product.id,
      productDrafts: {
        [product.id]: {
          quantity: 1,
          noteOptionIds: [],
          bundleChoiceIds: [],
        },
      },
      editingLineIds: { [product.id]: "line-meal" },
    });

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="qr-product-configuration-meal"');
    expect(html).toContain('data-testid="qr-product-configuration"');
    expect(html).toContain('max-h-full');
    expect(html).toContain('max-w-2xl');
    expect(html).toContain('data-testid="qr-configurator-option"');
    expect(html).toContain('role="radio"');
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain('sticky bottom-0');
    expect(html).not.toContain('type="radio"');
    expect(html).not.toContain('type="checkbox"');
    expect(html).toContain('id="qr-product-action-meal"');
    expect(html).toContain(baseProps.copy.finishEditingCartItem);
    expect(html).toContain(baseProps.copy.requiredNotes(product.name));
  });

  it("renders both preorder empty-state messages without changing their status semantics", () => {
    const selectTime = renderMenu({
      categories: [],
      visibleProducts: [],
      activeOrderingMode: "PREORDER",
      scheduledPickupAt: "",
    });
    const unavailable = renderMenu({
      categories: [],
      visibleProducts: [],
      activeOrderingMode: "PREORDER",
      scheduledPickupAt: "2026-08-13T02:00:00.000Z",
    });

    expect(selectTime).toContain('role="status"');
    expect(selectTime).toContain("請先確認並套用預約取餐時間，完成後才會顯示可點商品。");
    expect(unavailable).toContain('role="status"');
    expect(unavailable).toContain("此時段暫無可預約商品，請選擇其他取餐時間。");
  });

  it.each(["DEFAULT", "PREORDER", "DELIVERY"] as const)("shows compact checkmarks in %s while preserving selected, limited and single-choice states", (activeOrderingMode) => {
    const multipleProduct = {
      ...product,
      noteGroups: [{
        ...product.noteGroups[0],
        selectionMode: "MULTIPLE" as const,
        maxSelections: 2,
        options: [
          product.noteGroups[0].options[0],
          { ...product.noteGroups[0].options[0], id: "medium", name: "中辣" },
          { ...product.noteGroups[0].options[0], id: "hot", name: "大辣" },
        ],
      }],
    };
    const html = renderMenu({
      activeOrderingMode,
      scheduledPickupAt: "2099-09-11T04:00:00.000Z",
      visibleProducts: [multipleProduct],
      configuringProductId: product.id,
      productDrafts: { [product.id]: { quantity: 1, noteOptionIds: ["mild", "medium"], bundleChoiceIds: [] } },
    });
    expect(html).not.toContain("selection-toggle");
    expect(html.match(/data-checked="true" class="[^"]*rounded-md[^"]*">✓/g)).toHaveLength(2);
    expect(html.match(/data-checked="false" class="[^"]*rounded-md[^"]*">✓/g)).toHaveLength(1);
    expect(html).toContain('role="checkbox" aria-checked="false" disabled=""');
    expect(html).toContain('role="radio"');
    expect(html).not.toContain('type="checkbox"');
  });

  it("keeps sold-out products visible, greys the image, and blocks ordering controls", () => {
    const html = renderMenu({
      visibleProducts: [{
        ...product,
        isSoldOut: true,
        imageUrl: "https://example.test/sold-out.webp",
      }],
      configuringProductId: product.id,
      productDrafts: {
        [product.id]: {
          quantity: 1,
          noteOptionIds: [],
          bundleChoiceIds: [],
        },
      },
    });

    expect(html).toContain('data-testid="sold-out-image-overlay"');
    expect(html).toContain('data-testid="sold-out-badge"');
    expect(html).toContain("grayscale opacity-45");
    expect(html).toContain(baseProps.copy.soldOutBadge);
    expect(html).toContain('data-testid="qr-open-product-configurator" disabled=""');
    expect(html).not.toContain('data-testid="qr-product-configuration"');
  });
});
