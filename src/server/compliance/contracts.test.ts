import { describe, expect, it } from "vitest";
import { canTransition, complianceEnabled, incidentNotificationDue, requestCommand, requestDueAt } from "./contracts";
import { commandBinding, governanceCommand } from "./governance-contracts";
describe("privacy control boundaries", () => {
  it.each(["ACCESS", "COPY"] as const)("counts %s from receipt across the Taipei month boundary", (type) => {
    expect(requestDueAt(new Date("2026-08-31T23:30:00+08:00"), type).toISOString()).toBe("2026-09-15T15:30:00.000Z");
  });
  it("does not extend complaints or exceed Article 13 maxima", () => {
    const received = new Date("2026-09-01T00:00:00Z");
    expect(requestDueAt(received, "DELETE", 30).toISOString()).toBe("2026-10-31T00:00:00.000Z");
    expect(() => requestDueAt(received, "ACCESS", 16)).toThrow();
    expect(() => requestDueAt(received, "DELETE", 31)).toThrow();
    expect(() => requestDueAt(received, "COMPLAINT", 1)).toThrow();
  });
  it("cannot skip verification/review or reopen completed requests", () => {
    expect(canTransition("RECEIVED", "COMPLETED")).toBe(false);
    expect(canTransition("COMPLETED", "APPROVED")).toBe(false);
    expect(canTransition("REVIEWING", "REJECTED")).toBe(true);
  });
  it("rejects client-injected scope, roles and deadlines", () => {
    expect(requestCommand.safeParse({ operationId: crypto.randomUUID(), type: "DELETE", policyVersion: "v1", details: "test", organizationId: "other", dueAt: "2099-01-01" }).success).toBe(false);
  });
  it("sets 72 hours only for the applicable digital-industry trigger", () => {
    const input = { awarenessAt: new Date("2026-09-01T00:00:00Z"), digitalIndustryApplicable: true, normalOperationsAtRisk: true, largeSubjectImpact: null };
    expect(incidentNotificationDue(input)?.toISOString()).toBe("2026-09-04T00:00:00.000Z");
    expect(incidentNotificationDue({ ...input, digitalIndustryApplicable: null })).toBeNull();
    expect(incidentNotificationDue({ ...input, normalOperationsAtRisk: false, largeSubjectImpact: false })).toBeNull();
  });
  it("keeps compliance disabled unless explicitly enabled", () => {
    expect(complianceEnabled({})).toBe(false);
    expect(complianceEnabled({ COMPLIANCE_ENABLED: "false" })).toBe(false);
    expect(complianceEnabled({ COMPLIANCE_ENABLED: "true" })).toBe(true);
  });
  it("validates the deletion digest and binds the command to the organization", () => {
    const input = {
      action: "DELETE_EXECUTE",
      id: "00000000-0000-4000-8000-000000000001",
      expectedVersion: 1,
      planDigest: "a".repeat(64),
      reason: "synthetic request",
    };
    const command = governanceCommand.parse(input);
    expect(governanceCommand.safeParse({ ...input, planDigest: "invalid" }).success).toBe(false);
    expect(commandBinding("org-a", command)).not.toBe(commandBinding("org-b", command));
  });
});
