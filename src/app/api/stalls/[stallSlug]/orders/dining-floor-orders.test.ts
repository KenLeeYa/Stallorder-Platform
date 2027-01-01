import { beforeEach, expect, it, vi } from "vitest";
import { activeOrderStatuses, staffOrderSelect } from "@/lib/orders";
import DiningFloorPage from "@/app/staff/[stallSlug]/floor/page";
import { GET } from "./route";

const db = vi.hoisted(() => ({
  findMany: vi.fn(), settings: vi.fn(), membership: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({ prisma: {
  stall: { findFirst: async ({ where }: { where: { slug: string } }) => ({
    id: where.slug === "test" ? "s" : "other", organizationId: where.slug === "foreign" ? "foreign" : "o",
  }) },
  organizationMembership: { findMany: async () => [] },
  stallMembership: { findMany: db.membership },
  order: { findMany: db.findMany }, stallOrderingSettings: { findUnique: db.settings },
  diningTable: { findMany: async () => [] }, diningFloor: { findMany: async () => [] },
} }));
vi.mock("@/lib/auth", () => {
  const principal = async () => ({ user: { id: "staff" } });
  return { getPagePrincipal: principal, getRequestPrincipal: principal };
});
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
vi.mock("@/lib/audit", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/lib/security", () => ({ createRequestId: () => "r", hashClientIp: () => "hash" }));
vi.mock("@/components/dining-floor-board", () => ({ DiningFloorBoard: () => null }));

const context = { params: Promise.resolve({ stallSlug: "test" }) };
const read = (query = "?view=floor") => GET(new Request("http://localhost/orders" + query), context);

beforeEach(() => {
  vi.clearAllMocks();
  db.settings.mockResolvedValue({ dineInEnabled: true });
  db.membership.mockImplementation(async ({ where }) =>
    where.organizationId === "o" && where.stallId === "s" ? [{ role: "STAFF" }] : []);
});

it.each([49, 50, 51, 100])("returns the same complete floor snapshot for %i active orders", async count => {
  const rows = Array.from({ length: count }, (_, i) => ({
    id: String(i + 1).padStart(3, "0"), createdAt: new Date(0), fulfillmentType: "DINE_IN",
    diningTableId: i === 50 ? "unique" : "shared", status: "READY",
    items: [{ note: "note", noteOptions: [{ groupName: "g", optionName: "v" }] }],
  }));
  db.findMany.mockImplementation(async ({ take }) => rows.slice(0, take));
  const initial = (await DiningFloorPage(context)).props.initialOrders;
  expect(initial).toHaveLength(count);
  if (count >= 51) expect(initial[50].diningTableId).toBe("unique");
  const response = await read("?view=floor&organizationId=other&stallId=other");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect((await response.json()).orders).toEqual(initial);
  expect(db.findMany).toHaveBeenCalledTimes(2);
  const [first, second] = db.findMany.mock.calls;
  expect(second).toEqual(first);
  expect(first[0].where).toEqual({
    organizationId: "o", stallId: "s", diningTableId: { not: null }, fulfillmentType: "DINE_IN",
    status: { in: [...activeOrderStatuses] },
  });
  expect(activeOrderStatuses).not.toContain("COMPLETED");
  expect(first[0].orderBy).toEqual([{ createdAt: "asc" }, { id: "asc" }]);
  expect(Object.keys(first[0].select).sort()).toEqual([
    "createdAt", "customerName", "diningTableId", "fulfillmentType", "id", "items", "orderNo", "status", "tableLabel",
  ]);
  expect(first[0].select.items.select).toMatchObject({
    note: true, status: true, noteOptions: { select: { groupName: true, optionName: true } },
  });
});

it("keeps the normal orders GET and its permission unchanged", async () => {
  db.findMany.mockResolvedValue([{
    id: "pickup", fulfillmentType: "TAKEOUT", customerPhone: "mock", items: [], printJobs: [],
    createdAt: new Date(0), confirmationExpiresAt: new Date(0),
  }]);
  const response = await read("");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toMatchObject({
    orders: [{ id: "pickup", customerPhone: "mock", createdAt: new Date(0).toISOString(), primaryPrintStatus: null }],
  });
  expect(db.findMany).toHaveBeenCalledWith({
    where: { stallId: "s", status: { in: [...activeOrderStatuses] } },
    orderBy: { createdAt: "asc" }, select: staffOrderSelect,
  });
  expect(db.settings).not.toHaveBeenCalled();
});

it.each(["foreign", "other"])("denies both floor reads for %s stall", async stallSlug => {
  const target = { params: Promise.resolve({ stallSlug }) };
  await expect(DiningFloorPage(target)).rejects.toThrow(/404/);
  expect((await GET(new Request("http://localhost/orders?view=floor"), target)).status).toBe(404);
  expect(db.findMany).not.toHaveBeenCalled();
});

it("blocks non-floor and disabled requests before reading orders", async () => {
  db.membership.mockResolvedValueOnce([{ role: "KITCHEN" }]);
  expect((await read()).status).toBe(403);
  db.settings.mockResolvedValue({ dineInEnabled: false });
  expect((await read()).status).toBe(404);
  expect(db.findMany).not.toHaveBeenCalled();
});
