import { afterEach, describe, expect, it, vi } from "vitest";
const operations = vi.hoisted(() => ({
  getOfflineSyncContext: vi.fn(),
  loadOfflineSyncBatch: vi.fn(),
  markOfflineSyncAttempt: vi.fn(),
  getOfflineQueueSummary: vi.fn(),
  purgeExpiredOfflinePayloads: vi.fn(),
  applyOfflineSyncResponse: vi.fn(),
}));
vi.mock("@/offline/offline-operations", () => operations);
vi.mock("@/offline/offline-sync-lock", () => ({
  withOfflineSyncLock: async (_id: string, operation: () => Promise<unknown>) => ({
    acquired: true, value: await operation(),
  }),
}));
vi.mock("@/lib/csrf-client", () => ({ csrfHeaders: () => ({}) }));

import { synchronizeOfflineQueue } from "@/offline/sync-engine";

describe("offline cash retry backoff", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses durable admitted attempt count for a cash event, not always the first delay", async () => {
    operations.getOfflineSyncContext.mockResolvedValue({
      installationId: "device", deviceId: "device", permitToken: "fake",
    });
    operations.loadOfflineSyncBatch.mockResolvedValue([{ recordType: "CASH_EVENT", queueId: "cash" }]);
    operations.markOfflineSyncAttempt.mockResolvedValue([{ queueId: "cash", attempt: 4 }]);
    vi.stubGlobal("navigator", { onLine: true });
    const now = Date.parse("2026-12-28T01:00:00.000Z");
    vi.spyOn(Date, "now").mockReturnValue(now);
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      if (url === "/api/availability/config") {
        return Response.json({ staffOnline: "AVAILABLE" });
      }
      throw new Error("SYNTHETIC_UPLOAD_FAILURE");
    });

    const result = await synchronizeOfflineQueue({ stallId: "stall", stallSlug: "slug", fetchImpl });
    expect(result).toMatchObject({
      status: "FAILED",
      retryAt: new Date(now + 16_000).toISOString(),
      errorCode: "SYNTHETIC_UPLOAD_FAILURE",
    });
    expect(operations.markOfflineSyncAttempt).toHaveBeenCalledWith(
      ["cash"], "FAILED", new Date(now + 16_000), expect.any(Date), new Map([["cash", 4]]),
    );
  });
});
