import { describe, expect, it } from "vitest";
import { contactRetentionDue } from "./retention";

const endedAt = new Date("2026-09-01T00:00:00Z");
const now = new Date("2026-10-01T00:00:00Z");
const policy = { start_event: "PURPOSE_ENDED", retain_days: 30 };

describe("contact retention", () => {
  it("becomes due at the approved period boundary", () => {
    expect(contactRetentionDue(endedAt, policy, new Date(now.getTime() - 1))).toBe(false);
    expect(contactRetentionDue(endedAt, policy, now)).toBe(true);
  });

  it("requires a purpose end date and an applicable approved policy", () => {
    expect(contactRetentionDue(null, policy, now)).toBe(false);
    expect(contactRetentionDue(endedAt, undefined, now)).toBe(false);
    expect(contactRetentionDue(endedAt, { ...policy, start_event: "FISCAL_YEAR_ENDED" }, now)).toBe(false);
  });
});
