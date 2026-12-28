import { beforeEach, expect, it, vi } from "vitest";
import { PATCH as updateStall } from "./stalls/[stallId]/memberships/[membershipId]/route";
import { PATCH as updateOrganization } from "./organizations/[organizationId]/memberships/[membershipId]/route";

const db = vi.hoisted(() => {
  const membership = { findFirst: vi.fn(), update: vi.fn() };
  const tx = {
    $queryRaw: vi.fn(), stallMembership: membership, organizationMembership: membership,
    offlinePermit: { updateMany: vi.fn() }, clientDevice: { updateMany: vi.fn() },
  };
  return { ...tx, $transaction: (run: (client: typeof tx) => unknown) => run(tx) };
});
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/csrf", () => ({ validateCsrf: () => true }));
vi.mock("@/lib/audit", () => ({ recordAuditEvent: vi.fn() }));
vi.mock("@/lib/security", () => ({ hashClientIp: vi.fn() }));
vi.mock("@/lib/authorization", () => {
  const authorize = () => ({
    ok: true, requestId: "req", principal: { user: { id: "owner" } },
    workspace: { id: "org", roles: ["ORGANIZATION_OWNER"] },
  });
  return { authorizeOrganizationApiRequest: authorize, authorizeStallManagementApiRequest: authorize };
});

beforeEach(() => vi.resetAllMocks());

it.each(["stall", "organization"])("revokes only the affected profile's %s permits on disable", async (kind) => {
  const stall = kind === "stall";
  const data = stall ? { role: "STAFF", isActive: false }
    : { role: "ORGANIZATION_ADMIN", isActive: false, allStalls: true };
  const member = { ...data, id: "member", profileId: "target", organizationId: "org" };
  db.stallMembership.findFirst.mockResolvedValue({ ...member, isActive: true });
  db.stallMembership.update.mockResolvedValue(member);
  const response = await (stall ? updateStall : updateOrganization)(new Request("https://example.test", {
    method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(data),
  }), { params: Promise.resolve({ membershipId: "member", stallId: "stall", organizationId: "org" }) });
  expect(response.status).toBe(200);
  const scope = { organizationId: "org", profileId: "target", ...(stall ? { stallId: "stall" } : {}) };
  expect(db.offlinePermit.updateMany).toHaveBeenCalledWith({
    where: { ...scope, status: "ACTIVE" }, data: { status: "REVOKED", revokedAt: expect.any(Date) },
  });
  expect(db.clientDevice.updateMany).toHaveBeenCalledWith({ where: scope, data: { permitExpiresAt: null } });
});
