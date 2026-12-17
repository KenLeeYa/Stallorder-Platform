import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPrintQueueState,
  getAutoPrintState,
  printQueueCommandSchema,
  reconcileStalePrintJobs,
} from "@/lib/print-queue";

const mocks = vi.hoisted(() => ({
  printJobUpdateMany: vi.fn(),
  settingsFindFirst: vi.fn(),
  printerFindMany: vi.fn(),
  printRuleFindMany: vi.fn(),
  printJobFindMany: vi.fn(),
  categoryFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    stallOrderingSettings: { findFirst: mocks.settingsFindFirst },
    printer: { findMany: mocks.printerFindMany },
    printRule: { findMany: mocks.printRuleFindMany },
    printJob: {
      findMany: mocks.printJobFindMany,
      updateMany: mocks.printJobUpdateMany,
      fields: { maxAttempts: "maxAttempts" },
    },
    productCategory: { findMany: mocks.categoryFindMany },
  },
}));

const printerId = "44444444-4444-4444-8444-444444444444";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.settingsFindFirst.mockResolvedValue({ printModuleEnabled: true });
  mocks.printerFindMany.mockResolvedValue([]);
  mocks.printRuleFindMany.mockResolvedValue([]);
  mocks.printJobFindMany.mockResolvedValue([]);
  mocks.categoryFindMany.mockResolvedValue([]);
  mocks.printJobUpdateMany.mockResolvedValue({ count: 1 });
});

describe("integrated print center commands", () => {
  it("never reads receipts, item data or the catalog for staff agent refreshes", async () => {
    expect(await getAutoPrintState("stall", "org")).toEqual({printers:[], rules:[], jobs:[]});
    expect(mocks.categoryFindMany).not.toHaveBeenCalled();
    expect(mocks.printJobFindMany).not.toHaveBeenCalled();
    expect(mocks.printerFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({organizationId:"org",stallId:"stall"}),
      select: {id:true,name:true,connectionType:true,isEnabled:true,autoDetectEnabled:true,openCashDrawerOnCashPayment:true},
    }));
  });

  it("caps pending jobs per eligible printer so another printer backlog cannot hide Star jobs", async () => {
    const printerAId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const printerBId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const ineligiblePrinterId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const printerA = {
      id: printerAId,
      name: "Star A",
      connectionType: "WEBPRNT_BLUETOOTH",
      isEnabled: true,
      autoDetectEnabled: true,
      openCashDrawerOnCashPayment: false,
    };
    const printerB = {
      ...printerA,
      id: printerBId,
      name: "Star B",
    };
    const ruleFor = (printerId: string) => ({ printerId, isEnabled: true, autoPrint: true });
    const queuedAtFor = (index: number) => new Date(Date.UTC(2026, 11, 16, 0, index));
    const jobFor = (id: string, index: number, printerId: string) => ({
      id,
      status: "PENDING",
      queuedAt: queuedAtFor(index),
      printer: { id: printerId },
      printRule: { autoPrint: true },
    });
    const printerAJobIds = Array.from({ length: 100 }, (_, index) => `job-a-${String(index).padStart(3, "0")}`);
    const baseWhere = {
      stallId: "stall",
      organizationId: "org",
      status: "PENDING",
      attemptCount: { lt: "maxAttempts" },
      OR: null as unknown as [{ printerId: string }, { printerId: null }],
      printRule: { is: null as unknown as Record<string, unknown> },
    };

    mocks.printerFindMany.mockResolvedValue([printerA, printerB]);
    mocks.printRuleFindMany.mockResolvedValue([
      ruleFor(printerAId),
      ruleFor(printerBId),
      ruleFor(ineligiblePrinterId),
    ]);
    mocks.printJobFindMany.mockImplementation(async (args: {
      where: { printRule: { is: { printerId: string } } };
    }) => {
      const printerId = args.where.printRule.is.printerId;
      if (printerId === printerAId) {
        return printerAJobIds.map((id, index) => jobFor(id, index, printerAId));
      }
      if (printerId === printerBId) {
        return [jobFor("job-b-000", 100, printerBId)];
      }
      throw new Error("Ineligible printer must not be queried");
    });

    const result = await getAutoPrintState("stall", "org");

    expect(mocks.printJobFindMany).toHaveBeenCalledTimes(2);
    for (const [index, printerId] of [printerAId, printerBId].entries()) {
      expect(mocks.printJobFindMany.mock.calls[index][0]).toEqual({
        where: {
          ...baseWhere,
          OR: [{ printerId }, { printerId: null }],
          printRule: {
            is: {
              stallId: "stall",
              organizationId: "org",
              deletedAt: null,
              isEnabled: true,
              autoPrint: true,
              printerId,
            },
          },
        },
        orderBy: [{ queuedAt: "asc" }, { id: "asc" }],
        take: 100,
        select: {
          id: true,
          status: true,
          queuedAt: true,
          printer: { select: { id: true } },
          printRule: { select: { autoPrint: true } },
        },
      });
    }
    expect(result.jobs).toHaveLength(101);
    expect(result.jobs.map((job) => job.id)).toContain("job-b-000");
    expect(new Set(result.jobs.map((job) => job.id)).size).toBe(101);
    expect(result.jobs.every((job) => !("queuedAt" in job))).toBe(true);
    expect([...result.jobs].reverse().map((job) => job.id)).toEqual([
      ...printerAJobIds,
      "job-b-000",
    ]);
  });

  it("accepts an explicit CSRF-protected queue refresh command", () => {
    expect(printQueueCommandSchema.parse({ operation: "REFRESH" })).toEqual({ operation: "REFRESH" });
  });

  it("defaults a newly registered iPad printer to MCP31LB Bluetooth and 57–58 mm", () => {
    expect(printQueueCommandSchema.parse({ operation: "REGISTER_PRINTER", name: "櫃台" })).toEqual({
      operation: "REGISTER_PRINTER",
      name: "櫃台",
      connectionType: "WEBPRNT_BLUETOOTH",
      model: "MCP31LB",
      paperWidthMm: 58,
      autoDetectEnabled: true,
      openCashDrawerOnCashPayment: false,
    });
  });

  it("accepts a common kitchen routing rule", () => {
    const parsed = printQueueCommandSchema.safeParse({
      operation: "CREATE_RULE",
      rule: kitchenRule(),
    });

    expect(parsed.success).toBe(true);
  });

  it("accepts a tenant-scoped CloudPRNT credential rotation command", () => {
    expect(printQueueCommandSchema.parse({
      operation: "ROTATE_CLOUDPRNT_TOKEN",
      printerId,
    })).toEqual({ operation: "ROTATE_CLOUDPRNT_TOKEN", printerId });
  });

  it("rejects partial or split customer receipts to protect total accuracy", () => {
    const scoped = printQueueCommandSchema.safeParse({
      operation: "CREATE_RULE",
      rule: {
        ...kitchenRule(),
        documentType: "CUSTOMER_RECEIPT",
        trigger: "PAYMENT_COMPLETED",
        splitMode: "CATEGORY",
        productGroupIds: ["55555555-5555-4555-8555-555555555555"],
      },
    });

    expect(scoped.success).toBe(false);
    if (!scoped.success) {
      expect(scoped.error.issues.map((issue) => issue.message)).toEqual(expect.arrayContaining([
        "顧客明細不可依品項切單。",
        "顧客明細必須包含完整訂單。",
      ]));
    }
  });
});

describe("print queue query and reconciliation boundaries", () => {
  it("keeps queue state reads free of database writes", async () => {
    await getPrintQueueState(
      "22222222-2222-4222-8222-222222222222",
      "11111111-1111-4111-8111-111111111111",
    );

    expect(mocks.printJobUpdateMany).not.toHaveBeenCalled();
    expect(mocks.printRuleFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        stallId: "22222222-2222-4222-8222-222222222222",
        organizationId: "11111111-1111-4111-8111-111111111111",
        deletedAt: null,
      },
    }));
  });

  it("reconciles stale jobs only through the explicit command helper", async () => {
    await reconcileStalePrintJobs(
      "22222222-2222-4222-8222-222222222222",
      "11111111-1111-4111-8111-111111111111",
    );

    expect(mocks.printJobUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        organizationId: "11111111-1111-4111-8111-111111111111",
        stallId: "22222222-2222-4222-8222-222222222222",
        status: "PRINTING",
      }),
      data: {
        status: "FAILED",
        lastError: "PRINT_RESULT_UNKNOWN",
        nextRetryAt: null,
      },
    }));
  });

  it("returns a stable CloudPRNT Server URL without exposing the stored token hash", async () => {
    mocks.printerFindMany.mockResolvedValue([{
      id: printerId,
      organizationId: "11111111-1111-4111-8111-111111111111",
      stallId: "22222222-2222-4222-8222-222222222222",
      name: "廚房雲端印表機",
      connectionType: "CLOUDPRNT",
      model: "MCP31LB",
      paperWidthMm: 58,
      autoDetectEnabled: false,
      openCashDrawerOnCashPayment: false,
      isEnabled: true,
      deviceId: "PRN_abcdefghijklmnop",
      deviceTokenHash: "a".repeat(64),
      credentialVersion: 1,
      credentialRotatedAt: new Date("2026-09-03T00:00:00.000Z"),
      lastSeenAt: null,
      createdAt: new Date("2026-09-03T00:00:00.000Z"),
      updatedAt: new Date("2026-09-03T00:00:00.000Z"),
    }]);

    const previous = process.env.APP_BASE_URL;
    process.env.APP_BASE_URL = "https://app.qidaigo.com";
    try {
      const state = await getPrintQueueState(
        "22222222-2222-4222-8222-222222222222",
        "11111111-1111-4111-8111-111111111111",
      );

      expect(state.printers[0]).toMatchObject({
        deviceId: "PRN_abcdefghijklmnop",
        hasCloudPrntCredentials: true,
        cloudPrntServerUrl: "https://app.qidaigo.com/api/cloudprnt/v1/PRN_abcdefghijklmnop",
      });
      expect(JSON.stringify(state)).not.toContain("a".repeat(64));
      expect(state.printers[0]).not.toHaveProperty("deviceTokenHash");
    } finally {
      if (previous === undefined) delete process.env.APP_BASE_URL;
      else process.env.APP_BASE_URL = previous;
    }
  });
});

function kitchenRule() {
  return {
    name: "熱食工作站",
    printerId,
    isEnabled: true,
    documentType: "KITCHEN_TICKET",
    trigger: "ORDER_CONFIRMED",
    orderSources: ["QR_MENU", "STAFF_POS"],
    orderOrigins: [],
    fulfillmentTypes: ["TAKEOUT", "DINE_IN", "DELIVERY"],
    productCategoryIds: [],
    productGroupIds: [],
    copies: 1,
    fontScale: 1,
    splitMode: "CATEGORY",
    aggregateItems: true,
    autoPrint: true,
    sortOrder: 0,
  };
}
