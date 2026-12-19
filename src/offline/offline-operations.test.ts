import { afterEach, describe, expect, it, vi } from "vitest";
import { OFFLINE_MAX_SYNC_ATTEMPTS } from "@/offline/offline-contract";
import {
  createOfflineSyncQueueEntry,
  isOfflineSyncQueueEntryEligible,
  prepareOfflineOrderItemSnapshots,
} from "@/offline/offline-operations";

const productId = "10000000-0000-4000-8000-000000000001";
const noteGroupId = "20000000-0000-4000-8000-000000000001";
const eggId = "30000000-0000-4000-8000-000000000001";
const cheeseId = "30000000-0000-4000-8000-000000000002";

const catalog = {
  limits: {
    maxItemQuantity: 5,
    maxUniqueProducts: 1,
    maxTotalQuantity: 10,
    maxNoteLength: 100,
  },
  products: [{
    id: productId,
    categoryId: "40000000-0000-4000-8000-000000000001",
    name: "香酥雞排",
    description: null,
    imageUrl: null,
    price: 95,
    isActive: true,
    isEnabled: true,
    isSoldOut: false,
    availableFrom: null,
    availableUntil: null,
    noteGroups: [{
      id: noteGroupId,
      name: "加料",
      selectionMode: "MULTIPLE" as const,
      isRequired: false,
      minSelections: 0,
      maxSelections: 2,
      sortOrder: 0,
      isActive: true,
      options: [{
        id: eggId,
        name: "加蛋",
        priceDelta: 15,
        sortOrder: 0,
        isActive: true,
      }, {
        id: cheeseId,
        name: "加起司",
        priceDelta: 20,
        sortOrder: 1,
        isActive: true,
      }],
    }],
  }],
};

describe("offline staff order item preparation", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("creates independent snapshots for one product with different notes", () => {
    const snapshots = prepareOfflineOrderItemSnapshots([
      { productId, quantity: 2, note: "", noteOptionIds: [eggId] },
      { productId, quantity: 1, note: "", noteOptionIds: [cheeseId] },
    ], catalog, new Date("2026-08-06T01:00:00.000Z"));

    expect(snapshots).toHaveLength(2);
    expect(new Set(snapshots.map((item) => item.productId))).toEqual(new Set([productId]));
    expect(snapshots.map((item) => item.quantity)).toEqual([2, 1]);
    expect(snapshots.map((item) => item.noteOptions[0]?.optionName)).toEqual(["加蛋", "加起司"]);
    expect(snapshots.map((item) => item.unitPrice)).toEqual([110, 115]);
  });

  it("creates item identifiers when HTTP LAN browsers only expose getRandomValues", () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => bytes.fill(0));
    vi.stubGlobal("crypto", { getRandomValues });

    const [snapshot] = prepareOfflineOrderItemSnapshots([
      { productId, quantity: 1, note: "", noteOptionIds: [] },
    ], catalog, new Date("2026-08-06T01:00:00.000Z"));

    expect(snapshot.localItemId).toBe("00000000-0000-4000-8000-000000000000");
    expect(getRandomValues).toHaveBeenCalledOnce();
  });

  it("keeps products marked sold out online available for onsite staff orders", () => {
    const [snapshot] = prepareOfflineOrderItemSnapshots([
      { productId, quantity: 1, note: "", noteOptionIds: [] },
    ], {
      ...catalog,
      products: [{ ...catalog.products[0], isSoldOut: true }],
    }, new Date("2026-08-06T01:00:00.000Z"));

    expect(snapshot.productId).toBe(productId);
  });
});

describe("offline synchronization queue", () => {
  const now = new Date("2026-12-19T01:00:00.000Z");
  const queued = {
    queue_id: "a0000000-0000-4000-8000-000000000001",
    idempotency_key: "a0000000-0000-4000-8000-000000000002",
    entity_type: "ORDER" as const,
    entity_id: "a0000000-0000-4000-8000-000000000003",
    stall_id: "a0000000-0000-4000-8000-000000000004",
    status: "PENDING",
    retry_count: 0,
    next_attempt_at: now.toISOString(),
  };

  it("enqueues a due order with its stable idempotency key", () => {
    expect(createOfflineSyncQueueEntry({
      queueId: queued.queue_id,
      idempotencyKey: queued.idempotency_key,
      entityType: queued.entity_type,
      entityId: queued.entity_id,
      stallId: queued.stall_id,
      now,
    })).toMatchObject(queued);
  });

  it("dequeues only due retries below the attempt limit", () => {
    expect(isOfflineSyncQueueEntryEligible(queued, queued.stall_id, now)).toBe(true);
    expect(isOfflineSyncQueueEntryEligible({
      ...queued,
      status: "FAILED",
      retry_count: OFFLINE_MAX_SYNC_ATTEMPTS - 1,
    }, queued.stall_id, now)).toBe(true);
    expect(isOfflineSyncQueueEntryEligible({
      ...queued,
      status: "FAILED",
      retry_count: OFFLINE_MAX_SYNC_ATTEMPTS,
    }, queued.stall_id, now)).toBe(false);
    expect(isOfflineSyncQueueEntryEligible({
      ...queued,
      next_attempt_at: "2026-12-19T01:00:00.001Z",
    }, queued.stall_id, now)).toBe(false);
    expect(isOfflineSyncQueueEntryEligible({
      ...queued,
      status: "SYNCED",
    }, queued.stall_id, now)).toBe(false);
  });
});
