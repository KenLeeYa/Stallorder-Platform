import type { StaffOrderDto } from "@/lib/orders";
import { describe, expect, it, vi } from "vitest";
import {
  loadStaffOrderSnapshot,
  mergeStaffOrders,
} from "./staff-order-board-refresh";

describe("StaffOrderBoard authoritative snapshot", () => {
  it("fetches without cache and merges unsynchronized offline orders by creation time", async () => {
    const onlineA = staffOrder("online-a", "2026-08-13T01:00:00.000Z", "PUBLIC_QR");
    const onlineB = staffOrder("shared", "2026-08-13T03:00:00.000Z", "PUBLIC_QR");
    const offline = staffOrder("shared", "2026-08-13T02:00:00.000Z", "OFFLINE_POS");
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({
      orders: [onlineA, onlineB],
    }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }));

    const snapshot = await loadStaffOrderSnapshot({
      stallId: "stall-id",
      stallSlug: "stall-slug",
      fetchImpl,
      loadOfflineOrders: async () => [offline],
    });

    expect(fetchImpl).toHaveBeenCalledWith(
      "/api/stalls/stall-slug/orders",
      { cache: "no-store" },
    );
    expect(snapshot.onlineOrders).toEqual([onlineA, onlineB]);
    expect(snapshot.mergedOrders).toEqual([onlineA, offline]);
  });

  it("uses the server error from a failed authoritative fetch", async () => {
    await expect(loadStaffOrderSnapshot({
      stallId: "stall-id",
      stallSlug: "stall-slug",
      fetchImpl: async () => new Response(JSON.stringify({ error: "server said no" }), {
        status: 503,
        headers: { "content-type": "application/json" },
      }),
      loadOfflineOrders: async () => [],
    })).rejects.toThrow("server said no");
  });

  it("keeps the existing offline-wins merge contract", () => {
    const online = staffOrder("same", "2026-08-13T03:00:00.000Z", "PUBLIC_QR");
    const offline = staffOrder("same", "2026-08-13T02:00:00.000Z", "OFFLINE_POS");

    expect(mergeStaffOrders([online], [offline])).toEqual([offline]);
  });
});

function staffOrder(id: string, createdAt: string, source: StaffOrderDto["source"]) {
  return { id, createdAt, source } as StaffOrderDto;
}
