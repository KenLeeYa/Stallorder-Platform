import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ recheck: vi.fn(), authorize: vi.fn(), acquireLease: vi.fn(), findEvent: vi.fn() }));

vi.mock("@/lib/audit", () => ({ logEvent: vi.fn() }));
vi.mock("@/lib/authorization", () => ({ authorizeApiRequest: mocks.authorize, canContinueStaffStream: mocks.recheck }));
vi.mock("@/lib/prisma", () => ({ prisma: { orderEvent: { findFirst: mocks.findEvent } } }));
vi.mock("@/server/realtime/sse-admission", () => ({ acquireStaffSseLease: mocks.acquireLease }));

describe("staff order SSE admission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authorize.mockResolvedValue({
      ok: true,
      requestId: "request-1",
      principal: { user: { id: "profile-1" } },
      stall: { id: "stall-1" },
    });
  });

  it("releases a lease when the request was aborted during admission", async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    mocks.acquireLease.mockResolvedValue({ allowed: true, release });
    const { GET } = await import("./route");
    const response = await GET(new Request("https://example.test", { signal: AbortSignal.abort() }), {
      params: Promise.resolve({ stallSlug: "demo" }),
    });
    try {
      expect(mocks.findEvent).not.toHaveBeenCalled();
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      await response.body?.cancel();
    }
  });

  it("delivers only the orders event after the baseline and permission check", async () => {
    vi.useFakeTimers();
    const release = vi.fn().mockResolvedValue(undefined);
    mocks.acquireLease.mockResolvedValue({ allowed: true, release });
    mocks.findEvent.mockResolvedValueOnce(null).mockResolvedValue({ id: "next" });
    mocks.recheck.mockResolvedValue(true);
    const { GET } = await import("./route");
    const request = new Request("https://example.test");
    const response = await GET(request, { params: Promise.resolve({ stallSlug: "demo" }) });
    const reader = response.body!.getReader();
    try {
      expect(mocks.authorize).toHaveBeenCalledWith(request, "demo", "VIEW_ORDERS");
      await reader.read();
      expect(new TextDecoder().decode((await reader.read()).value)).toContain("event: ready");
      await vi.advanceTimersByTimeAsync(1_000);
      expect(new TextDecoder().decode((await reader.read()).value)).toContain("event: orders");
    } finally {
      await reader.cancel();
      vi.useRealTimers();
    }
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("closes before sending a change after access is revoked", async () => {
    vi.useFakeTimers();
    const release = vi.fn().mockResolvedValue(undefined);
    mocks.acquireLease.mockResolvedValue({ allowed: true, release });
    mocks.findEvent.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "new" });
    mocks.recheck.mockResolvedValue(false);
    const controller = new AbortController();
    try {
      const { GET } = await import("./route");
      const response = await GET(new Request("https://example.test", { signal: controller.signal }), {
        params: Promise.resolve({ stallSlug: "demo" }),
      });
      const reader = response.body!.getReader();
      await reader.read();
      expect(new TextDecoder().decode((await reader.read()).value)).toContain("ready");
      await vi.advanceTimersByTimeAsync(1000);
      expect(mocks.recheck).toHaveBeenCalledWith(expect.any(Request), "demo", "stall-1", "profile-1", "VIEW_ORDERS");
      expect((await reader.read()).done).toBe(true);
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      controller.abort();
      vi.useRealTimers();
    }
  });

  it("rechecks idle access and releases the lease on authorization errors", async () => {
    vi.useFakeTimers();
    const release = vi.fn().mockResolvedValue(undefined);
    mocks.acquireLease.mockResolvedValue({ allowed: true, release });
    mocks.findEvent.mockResolvedValue(null);
    mocks.recheck.mockRejectedValueOnce(new Error("unavailable"));
    const controller = new AbortController();
    try {
      const { GET } = await import("./route");
      await GET(new Request("https://example.test", { signal: controller.signal }), {
        params: Promise.resolve({ stallSlug: "demo" }),
      });
      await vi.advanceTimersByTimeAsync(15_000);
      expect(mocks.recheck).toHaveBeenCalledTimes(1);
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      controller.abort();
      vi.useRealTimers();
    }
  });

  it("returns 429 without polling when the stream lease is full", async () => {
    mocks.acquireLease.mockResolvedValue({ allowed: false, retryAfterSeconds: 20, release: vi.fn() });
    const route = await import("./route");
    const response = await route.GET(new Request("https://example.test/api/stalls/demo/orders/stream"), {
      params: Promise.resolve({ stallSlug: "demo" }),
    });
    expect(response.status).toBe(429);
    expect(mocks.acquireLease).toHaveBeenCalledWith({
      profileId: "profile-1", stallId: "stall-1", streamKind: "orders",
    });
    expect(mocks.findEvent).not.toHaveBeenCalled();
  });
});
