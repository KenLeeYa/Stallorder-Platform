import { beforeEach, describe, expect, it, vi } from "vitest";

const database = vi.hoisted(() => {
  // Mock only IndexedDB's persistence boundary; exercise the real queue operations.
  const stores = new Map<string, Map<string, Record<string, unknown>>>();
  function store(name: string) {
    let values = stores.get(name);
    if (!values) {
      values = new Map();
      stores.set(name, values);
    }
    return values;
  }
  return { stores, store };
});
vi.mock("@/offline/offline-db", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/offline/offline-db")>(),
  openOfflineDatabase: async () => ({
    transaction: () => ({
      objectStore: (name: string) => ({
        get: (id: string) => database.store(name).get(id),
        getAll: () => [...database.store(name).values()],
        put: (row: Record<string, unknown>) => database.store(name)
          .set(String(row.queue_id ?? row.local_order_id), row),
      }),
    }),
    close: () => undefined,
  }),
  requestResult: async (result: unknown) => result,
  transactionComplete: async () => undefined,
}));

import { OFFLINE_APP_PROTOCOL_VERSION, OFFLINE_MAX_SYNC_ATTEMPTS } from "@/offline/offline-contract";
import {
  createOfflineSyncQueueEntry,
  getOfflineQueueSummary,
  isOfflineSyncQueueEntryEligible,
  markOfflineSyncAttempt,
} from "@/offline/offline-operations";

const now = new Date("2026-12-28T01:00:00.000Z");
const stallId = "10000000-0000-4000-8000-000000000001";
const orderId = "20000000-0000-4000-8000-000000000001";
const idempotencyKey = "30000000-0000-4000-8000-000000000001";
const cashIdempotencyKey = "30000000-0000-4000-8000-000000000002";
const orderQueueId = "order-queue";
const cashQueueId = "cash-queue";
function queue(queueId: string, entityType: "ORDER" | "CASH_EVENT", entityId: string) {
  return createOfflineSyncQueueEntry({
    queueId, idempotencyKey: entityType === "ORDER" ? idempotencyKey : cashIdempotencyKey,
    entityType, entityId, stallId, now,
  });
}
function order(retryCount: number) {
  return {
    offlineOrderId: orderId,
    deviceId: "40000000-0000-4000-8000-000000000001",
    organizationId: "50000000-0000-4000-8000-000000000001",
    stallId,
    localSequence: 1,
    localDisplayNumber: "OFF-400000-20261228-1",
    menuSnapshotVersion: 1,
    itemsSnapshot: [{
      localItemId: "60000000-0000-4000-8000-000000000001",
      productId: "70000000-0000-4000-8000-000000000001",
      name: "item", baseUnitPrice: 100, unitPrice: 100,
      quantity: 1, note: "", noteOptions: [],
    }],
    subtotal: 100, discountAmount: 0, total: 100, currency: "TWD",
    paymentMethod: null, paymentStatus: "UNPAID", orderStatus: "LOCAL_CONFIRMED",
    customerLabel: "synthetic", customerContact: "", note: "",
    createdAtDevice: now.toISOString(), updatedAtDevice: now.toISOString(),
    idempotencyKey, syncStatus: "FAILED", retryCount, lastRetryAt: null,
    promotionEpoch: "1", protocolVersion: OFFLINE_APP_PROTOCOL_VERSION,
  };
}
function persistedQueue(id: string) {
  return database.store("sync_queue").get(id)! as ReturnType<typeof queue>;
}

describe("offline queue attempt admission", () => {
  beforeEach(() => database.stores.clear());

  it("charges both order and cash attempts before upload and never again on failure", async () => {
    const previousCount = OFFLINE_MAX_SYNC_ATTEMPTS - 1;
    database.store("sync_queue").set(orderQueueId, {
      ...queue(orderQueueId, "ORDER", orderId), status: "FAILED", retry_count: previousCount,
    });
    database.store("sync_queue").set(cashQueueId, {
      ...queue(cashQueueId, "CASH_EVENT", "cash-event"), status: "FAILED", retry_count: previousCount,
    });
    database.store("offline_orders").set(orderId, {
      local_order_id: orderId, stall_id: stallId, sync_status: "FAILED",
      payload: order(previousCount),
    });
    const retryAt = new Date(now.getTime() + 60_000);

    expect(await markOfflineSyncAttempt([orderQueueId, cashQueueId], "PROCESSING", retryAt, now))
      .toEqual([{ queueId: orderQueueId, attempt: OFFLINE_MAX_SYNC_ATTEMPTS },
        { queueId: cashQueueId, attempt: OFFLINE_MAX_SYNC_ATTEMPTS }]);
    expect(persistedQueue(orderQueueId)).toMatchObject({
      retry_count: OFFLINE_MAX_SYNC_ATTEMPTS, status: "PROCESSING", idempotency_key: idempotencyKey,
    });
    expect(persistedQueue(cashQueueId).retry_count).toBe(OFFLINE_MAX_SYNC_ATTEMPTS);
    expect(database.store("offline_orders").get(orderId)?.payload).toMatchObject({
      retryCount: OFFLINE_MAX_SYNC_ATTEMPTS, syncStatus: "PROCESSING", idempotencyKey,
    });

    await markOfflineSyncAttempt([orderQueueId, cashQueueId], "FAILED", retryAt, now);
    expect(persistedQueue(orderQueueId).retry_count).toBe(OFFLINE_MAX_SYNC_ATTEMPTS);
    expect(persistedQueue(cashQueueId).retry_count).toBe(OFFLINE_MAX_SYNC_ATTEMPTS);
    expect(database.store("offline_orders").get(orderId)?.payload).toMatchObject({
      retryCount: OFFLINE_MAX_SYNC_ATTEMPTS, syncStatus: "FAILED", idempotencyKey,
    });
    expect(isOfflineSyncQueueEntryEligible(persistedQueue(orderQueueId), stallId, retryAt)).toBe(false);
    expect(isOfflineSyncQueueEntryEligible(persistedQueue(cashQueueId), stallId, retryAt)).toBe(false);
    expect(await getOfflineQueueSummary(stallId)).toMatchObject({
      pendingCount: 2, retryExhaustedCount: 2,
    });
  });

  it("refuses a stale admission and ignores a failure from an expired prior attempt", async () => {
    database.store("sync_queue").set(cashQueueId, queue(cashQueueId, "CASH_EVENT", "cash-event"));
    const lease = new Date(now.getTime() + 60_000);
    expect(await markOfflineSyncAttempt([cashQueueId], "PROCESSING", lease, now))
      .toEqual([{ queueId: cashQueueId, attempt: 1 }]);
    expect(await markOfflineSyncAttempt([cashQueueId], "PROCESSING", lease, now)).toEqual([]);
    const nextLease = new Date(lease.getTime() + 60_000);
    await markOfflineSyncAttempt([cashQueueId], "PROCESSING", nextLease, lease);
    await markOfflineSyncAttempt([cashQueueId], "FAILED", lease, lease, new Map([[cashQueueId, 1]]));
    expect(persistedQueue(cashQueueId)).toMatchObject({
      retry_count: 2, status: "PROCESSING", next_attempt_at: nextLease.toISOString(),
    });
  });

  it("does not downgrade a completed server receipt after a local cleanup error", async () => {
    database.store("sync_queue").set(cashQueueId, {
      ...queue(cashQueueId, "CASH_EVENT", "cash-event"),
      status: "SYNCED", retry_count: 2,
    });
    await markOfflineSyncAttempt([cashQueueId], "FAILED", now, now);
    expect(persistedQueue(cashQueueId)).toMatchObject({ status: "SYNCED", retry_count: 2 });
    expect(await getOfflineQueueSummary(stallId)).toMatchObject({ pendingCount: 0 });
  });

  it("limits crashed attempts and reports an exhausted lease even with other eligible work", async () => {
    database.store("sync_queue").set(cashQueueId, queue(cashQueueId, "CASH_EVENT", "cash-event"));
    database.store("sync_queue").set(orderQueueId, queue(orderQueueId, "ORDER", orderId));
    // No FAILED callback: every page closes just after its durable PROCESSING claim.
    let current = now;
    for (let attempt = 1; attempt <= OFFLINE_MAX_SYNC_ATTEMPTS; attempt += 1) {
      const lease = new Date(current.getTime() + 60_000);
      expect(isOfflineSyncQueueEntryEligible(persistedQueue(cashQueueId), stallId, current)).toBe(true);
      await markOfflineSyncAttempt([cashQueueId], "PROCESSING", lease, current);
      current = lease;
    }
    expect(isOfflineSyncQueueEntryEligible(persistedQueue(cashQueueId), stallId, current)).toBe(false);
    expect(isOfflineSyncQueueEntryEligible(persistedQueue(orderQueueId), stallId, current)).toBe(true);
    expect(await getOfflineQueueSummary(stallId, current)).toMatchObject({
      pendingCount: 2, retryExhaustedCount: 1,
    });
    expect(persistedQueue(cashQueueId)).toMatchObject({
      status: "PROCESSING", idempotency_key: cashIdempotencyKey,
    });
  });
});
