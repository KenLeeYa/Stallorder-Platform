import { beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => ({
  stallProductFindMany: vi.fn(),
  diningTableFindMany: vi.fn(),
  settingsFindUniqueOrThrow: vi.fn(),
  settingsFindUnique: vi.fn(),
  queryRaw: vi.fn(),
}));

vi.mock("@/server/e-invoice/checkout-preference-service", () => ({
  getPublicEInvoiceCheckoutConfig: async () => ({ enabled: true, choices: { mobileBarcode: true, business: true } }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    stallProduct: { findMany: database.stallProductFindMany },
    diningTable: { findMany: database.diningTableFindMany },
    stallOrderingSettings: {
      findUniqueOrThrow: database.settingsFindUniqueOrThrow,
      findUnique: database.settingsFindUnique,
    },
    $queryRaw: database.queryRaw,
  },
}));

import { getStaffOrderPageConfiguration } from "./staff-order-catalog";

const organizationId = "10000000-0000-4000-8000-000000000001";
const stallId = "20000000-0000-4000-8000-000000000001";

function assignment(input: {
  bundleId: string;
  soldOut?: boolean;
  kind?: "SINGLE" | "BUNDLE";
  componentKind?: "SINGLE" | "BUNDLE";
  componentActive?: boolean;
  componentStallId?: string;
  minSelections?: number;
  stallSortOrder?: number;
  productSortOrder?: number;
  productName?: string;
  categoryName?: string;
  categorySortOrder?: number;
  groupName?: string | null;
  groupSortOrder?: number;
}) {
  const kind = input.kind ?? "BUNDLE";
  return {
    priceOverride: null,
    sortOrder: input.stallSortOrder ?? 0,
    product: {
      id: input.bundleId,
      organizationId,
      name: input.productName ?? (kind === "BUNDLE" ? "招牌套餐" : "單點河粉"),
      description: "",
      defaultPrice: 100,
      isOrderDiscountEligible: true,
      kind,
      imageUrl: null,
      sortOrder: input.productSortOrder ?? 0,
      category: { name: input.categoryName ?? "主食", sortOrder: input.categorySortOrder ?? 0 },
      group: input.groupName ? { name: input.groupName, sortOrder: input.groupSortOrder ?? 0 } : null,
      bundleChoiceGroups: kind === "BUNDLE" ? [{
        id: `${input.bundleId.slice(0, -1)}2`,
        organizationId,
        bundleProductId: input.bundleId,
        name: "主餐",
        minSelections: input.minSelections ?? 1,
        maxSelections: 1,
        choices: [{
          id: `${input.bundleId.slice(0, -1)}3`,
          organizationId,
          choiceGroupId: `${input.bundleId.slice(0, -1)}2`,
          quantity: 1,
          priceDelta: 20,
          isEnabled: true,
          componentProduct: {
            organizationId,
            name: "河粉",
            kind: input.componentKind ?? "SINGLE",
            isActive: input.componentActive ?? true,
            category: { isActive: true },
            stallProducts: [{
              organizationId,
              stallId: input.componentStallId ?? stallId,
              isEnabled: true,
              isSoldOut: input.soldOut ?? false,
              availableFrom: null,
              availableUntil: null,
            }],
          },
        }],
      }] : [],
      noteGroupAssignments: [],
    },
  };
}

describe("店員點餐套餐目錄", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    database.diningTableFindMany.mockResolvedValue([]);
    database.queryRaw.mockResolvedValue([{ slots: [] }]);
    database.settingsFindUniqueOrThrow.mockResolvedValue({
      dineInEnabled: false,
      staffDeliveryEnabled: false,
      printModuleEnabled: false,
      kdsModuleEnabled: false,
      paymentModuleEnabled: true,
      discountModuleEnabled: false,
      discountApprovalThresholdBps: 8000,
      preorderReminderMinutes: 30,
      businessDayCutoffHour: 0,
      maxItemQuantity: 20,
      maxUniqueProducts: 20,
      maxTotalQuantity: 40,
      maxNoteLength: 200,
    });
  });

  it("保留只對線上標記售完的品項，並排除其他不可供應元件", async () => {
    const availableBundleId = "30000000-0000-4000-8000-000000000001";
    const soldOutBundleId = "40000000-0000-4000-8000-000000000001";
    const singleId = "50000000-0000-4000-8000-000000000001";
    const nestedBundleId = "60000000-0000-4000-8000-000000000001";
    const inactiveComponentBundleId = "70000000-0000-4000-8000-000000000001";
    const wrongStallBundleId = "80000000-0000-4000-8000-000000000001";
    database.stallProductFindMany.mockResolvedValue([
      assignment({ bundleId: availableBundleId }),
      assignment({ bundleId: soldOutBundleId, soldOut: true }),
      assignment({ bundleId: nestedBundleId, componentKind: "BUNDLE" }),
      assignment({ bundleId: inactiveComponentBundleId, componentActive: false }),
      assignment({
        bundleId: wrongStallBundleId,
        componentStallId: "20000000-0000-4000-8000-000000000002",
      }),
      assignment({ bundleId: singleId, kind: "SINGLE" }),
    ]);

    const configuration = await getStaffOrderPageConfiguration(stallId, organizationId, true);
    expect(configuration.catalog?.invoiceCheckout?.choices.mobileBarcode).toBe(true);

    expect(configuration.catalog?.products.map((product) => product.id)).toEqual([
      availableBundleId,
      soldOutBundleId,
      singleId,
    ]);
    expect(configuration.catalog?.products[0]).toMatchObject({
      kind: "BUNDLE",
      price: 100,
      isOrderDiscountEligible: true,
      bundleChoiceGroups: [{
        name: "主餐",
        choices: [{ name: "河粉", quantity: 1, priceDelta: 20 }],
      }],
    });
    expect(configuration.catalog?.products[1]).toMatchObject({
      kind: "BUNDLE",
      bundleChoiceGroups: [{ choices: [{ name: "河粉" }] }],
    });
    expect(configuration.catalog?.products[2]).toMatchObject({
      kind: "SINGLE",
      bundleChoiceGroups: [],
    });
    expect(database.stallProductFindMany.mock.calls[0]?.[0]?.where).not.toHaveProperty("isSoldOut");
  });

  it("keeps an online-sold-out optional bundle choice available to staff", async () => {
    const optionalBundleId = "90000000-0000-4000-8000-000000000001";
    database.stallProductFindMany.mockResolvedValue([
      assignment({ bundleId: optionalBundleId, soldOut: true, minSelections: 0 }),
    ]);

    const configuration = await getStaffOrderPageConfiguration(stallId, organizationId, true);

    expect(configuration.catalog?.products).toMatchObject([{
      id: optionalBundleId,
      kind: "BUNDLE",
      bundleChoiceGroups: [{ minSelections: 0, choices: [{ name: "河粉" }] }],
    }]);
  });

  it("uses the configured category, group, stall product, and shared product ordering", async () => {
    const firstId = "91000000-0000-4000-8000-000000000001";
    const stallSecondId = "92000000-0000-4000-8000-000000000001";
    const productSecondId = "93000000-0000-4000-8000-000000000001";
    const groupSecondId = "94000000-0000-4000-8000-000000000001";
    const categorySecondId = "95000000-0000-4000-8000-000000000001";
    database.stallProductFindMany.mockResolvedValue([
      assignment({ bundleId: categorySecondId, kind: "SINGLE", categoryName: "飲料", categorySortOrder: 1 }),
      assignment({ bundleId: groupSecondId, kind: "SINGLE", groupName: "經典", groupSortOrder: 1 }),
      assignment({ bundleId: productSecondId, kind: "SINGLE", groupName: "熱銷", productSortOrder: 1 }),
      assignment({ bundleId: stallSecondId, kind: "SINGLE", groupName: "熱銷", stallSortOrder: 1 }),
      assignment({ bundleId: firstId, kind: "SINGLE", groupName: "熱銷" }),
    ]);

    const configuration = await getStaffOrderPageConfiguration(stallId, organizationId, true);

    expect(configuration.catalog?.products.map((product) => product.id)).toEqual([
      firstId,
      productSecondId,
      stallSecondId,
      groupSecondId,
      categorySecondId,
    ]);
    expect(configuration.catalog?.products[0]).toMatchObject({ category: "主食", group: "熱銷" });
  });

  it("groups physical and legacy tables with a floor name for staff ordering", async () => {
    database.stallProductFindMany.mockResolvedValue([]);
    database.diningTableFindMany.mockResolvedValue([
      { id: "table-1", label: "A1", floorId: null, floor: null },
      { id: "table-2", label: "B1", floorId: "floor-2", floor: { name: "2樓" } },
    ]);

    const configuration = await getStaffOrderPageConfiguration(stallId, organizationId, true);

    expect(configuration.catalog?.tables).toEqual([
      { id: "table-1", label: "A1", floorId: null, floorName: "1樓" },
      { id: "table-2", label: "B1", floorId: "floor-2", floorName: "2樓" },
    ]);
  });

  it("returns server-generated fulfillment slots for staff pickup and delivery", async () => {
    const slots = ["2026-08-07T04:00:00+00:00", "2026-08-07T04:30:00+00:00"];
    database.stallProductFindMany.mockResolvedValue([]);
    database.queryRaw.mockResolvedValue([{ slots }]);

    const configuration = await getStaffOrderPageConfiguration(stallId, organizationId, true);

    expect(configuration.catalog?.fulfillmentSlots).toEqual(slots);
  });
});
