import { describe, expect, it } from "vitest";
import {
  readRecentCustomerStores,
  RECENT_CUSTOMER_STORES_KEY,
  rememberRecentCustomerStore,
} from "@/lib/recent-customer-stores";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("recent customer stores", () => {
  it("stores only normalized public identifiers, newest first without duplicates", () => {
    const storage = memoryStorage();
    rememberRecentCustomerStore(storage, " AMING-01 ");
    rememberRecentCustomerStore(storage, "second-store");
    rememberRecentCustomerStore(storage, "aming-01");
    expect(readRecentCustomerStores(storage)).toEqual(["aming-01", "second-store"]);
    expect(storage.getItem(RECENT_CUSTOMER_STORES_KEY)).toBe('["aming-01","second-store"]');
  });

  it("bounds history to three stores and ignores malformed or non-identifier data", () => {
    const storage = memoryStorage();
    storage.setItem(RECENT_CUSTOMER_STORES_KEY, JSON.stringify([
      "valid-store", "../private", { name: "顧客姓名", phone: "0912000000" }, 42,
    ]));
    expect(readRecentCustomerStores(storage)).toEqual(["valid-store"]);
    for (const identifier of ["store-one", "store-two", "store-three", "store-four"]) {
      rememberRecentCustomerStore(storage, identifier);
    }
    expect(readRecentCustomerStores(storage)).toEqual(["store-four", "store-three", "store-two"]);
  });

  it("keeps the entry usable when browser storage is unavailable", () => {
    const storage = {
      getItem: () => { throw new Error("storage unavailable"); },
      setItem: () => { throw new Error("storage unavailable"); },
    };
    expect(readRecentCustomerStores(storage)).toEqual([]);
    expect(() => rememberRecentCustomerStore(storage, "aming-01")).not.toThrow();
  });
});
