export const RECENT_CUSTOMER_STORES_KEY = "stallorder:customer:recent-stores:v1";
const RECENT_CUSTOMER_STORE_LIMIT = 3;
const PUBLIC_STORE_IDENTIFIER = /^[a-z0-9-]{2,50}$/;

type RecentStoreStorage = Pick<Storage, "getItem" | "setItem">;

export function normalizeCustomerStoreIdentifier(value: unknown) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return PUBLIC_STORE_IDENTIFIER.test(normalized) ? normalized : null;
}

export function readRecentCustomerStores(storage: RecentStoreStorage) {
  try {
    const value: unknown = JSON.parse(storage.getItem(RECENT_CUSTOMER_STORES_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return [...new Set(value.map(normalizeCustomerStoreIdentifier).filter(
      (identifier): identifier is string => Boolean(identifier),
    ))].slice(0, RECENT_CUSTOMER_STORE_LIMIT);
  } catch {
    return [];
  }
}

export function rememberRecentCustomerStore(storage: RecentStoreStorage, value: string) {
  const identifier = normalizeCustomerStoreIdentifier(value);
  if (!identifier) return;
  const identifiers = [
    identifier,
    ...readRecentCustomerStores(storage).filter((candidate) => candidate !== identifier),
  ].slice(0, RECENT_CUSTOMER_STORE_LIMIT);
  try {
    storage.setItem(RECENT_CUSTOMER_STORES_KEY, JSON.stringify(identifiers));
  } catch {
    return undefined;
  }
}
