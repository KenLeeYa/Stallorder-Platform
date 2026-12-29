import type { StaffOrderDto } from "@/lib/orders";

export function pendingPrintIds(
  orders: readonly Pick<StaffOrderDto, "id" | "source" | "primaryPrintStatus">[],
  previous: ReadonlySet<string> = new Set(),
) {
  const ids = new Set<string>();
  let added = false;
  for (const order of orders) {
    if (order.source === "OFFLINE_POS" || order.primaryPrintStatus !== "PENDING") continue;
    ids.add(order.id);
    if (!previous.has(order.id)) added = true;
  }
  return { ids, added };
}

export type StaffOrderSnapshot = {
  onlineOrders: StaffOrderDto[];
  mergedOrders: StaffOrderDto[];
};

export async function loadStaffOrderSnapshot(input: {
  stallId: string;
  stallSlug: string;
  fetchImpl?: typeof fetch;
  loadOfflineOrders: (stallId: string) => Promise<StaffOrderDto[]>;
}): Promise<StaffOrderSnapshot> {
  const fetchImpl = input.fetchImpl ?? fetch;
  const response = await fetchImpl(
    `/api/stalls/${input.stallSlug}/orders`,
    { cache: "no-store" },
  );
  const payload = await response.json() as {
    orders?: StaffOrderDto[];
    error?: string;
  };
  if (!response.ok) throw new Error(payload.error ?? "目前無法更新訂單。");
  const onlineOrders = payload.orders ?? [];
  const offlineOrders = await input.loadOfflineOrders(input.stallId);
  return {
    onlineOrders,
    mergedOrders: mergeStaffOrders(onlineOrders, offlineOrders),
  };
}

export function mergeStaffOrders(
  onlineOrders: StaffOrderDto[],
  offlineOrders: StaffOrderDto[],
) {
  const merged = new Map(onlineOrders.map((order) => [order.id, order]));
  offlineOrders.forEach((order) => merged.set(order.id, order));
  return [...merged.values()]
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}
