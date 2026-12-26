import { beforeEach, expect, it, vi } from "vitest";
import { canContinueStaffStream } from "./authorization";

const mocks = vi.hoisted(() => ({
  principal: vi.fn(), stall: vi.fn(), organizations: vi.fn(), memberships: vi.fn(),
}));
vi.mock("./auth", () => ({ getRequestPrincipal: mocks.principal }));
vi.mock("./prisma", () => ({
  prisma: {
    stall: { findFirst: mocks.stall },
    organizationMembership: { findMany: mocks.organizations },
    stallMembership: { findMany: mocks.memberships },
  },
}));

const check = () => canContinueStaffStream(new Request("https://example.test"), "demo", "s", "p", "VIEW_ORDERS");

beforeEach(() => {
  vi.resetAllMocks();
  mocks.principal.mockResolvedValue({ user: { id: "p" } });
  mocks.stall.mockResolvedValue({ id: "s", organizationId: "org" });
  mocks.organizations.mockResolvedValue([]);
  mocks.memberships.mockResolvedValue([{ role: "STAFF" }]);
});

it("rechecks live session and active scoped grants on the same connection", async () => {
  expect(await check()).toBe(true);
  expect(mocks.memberships).toHaveBeenCalledWith({
    where: { profileId: "p", stallId: "s", organizationId: "org", isActive: true },
  });
  expect(mocks.organizations).toHaveBeenCalledWith({
    where: { profileId: "p", organizationId: "org", isActive: true },
  });
  mocks.memberships.mockResolvedValue([]);
  expect(await check()).toBe(false);
  mocks.memberships.mockResolvedValue([{ role: "KITCHEN" }]);
  expect(await check()).toBe(false);
  mocks.organizations.mockResolvedValue([{ role: "ORGANIZATION_OWNER" }]);
  expect(await check()).toBe(true);
  mocks.stall.mockResolvedValueOnce({ id: "different", organizationId: "org" });
  expect(await check()).toBe(false);
  mocks.principal.mockResolvedValue(null);
  expect(await check()).toBe(false);
});
