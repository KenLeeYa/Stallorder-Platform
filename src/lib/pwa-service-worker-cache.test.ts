import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

function workerFetchHandler() {
  const listeners = new Map<string, (event: unknown) => void>();
  const context = {
    URL, URLSearchParams, Response, Request, Set, Map, Date, Promise,
    fetch: vi.fn(),
    caches: { open: vi.fn(), match: vi.fn(), keys: vi.fn() },
    indexedDB: {},
    self: {
      location: {
        hostname: "qa.example.test",
        href: "https://qa.example.test/sw.js",
        origin: "https://qa.example.test",
      },
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        listeners.set(type, listener);
      },
    },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), context);
  return {
    fetchListener: listeners.get("fetch")!,
    fetchMock: context.fetch,
    cacheMatch: context.caches.match,
  };
}

describe("Service Worker sensitive response cache boundary", () => {
  it.each(["/api/auth/me", "/api/auth/login", "/api/payments/attempts", "/api/merchant/reports"])(
    "leaves sensitive GET %s to the browser network path",
    (pathname) => {
      const { fetchListener, fetchMock } = workerFetchHandler();
      const respondWith = vi.fn();
      fetchListener({ request: new Request(`https://qa.example.test${pathname}`), respondWith });
      expect(respondWith).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("does not intercept sensitive non-GET requests", () => {
    const { fetchListener, fetchMock } = workerFetchHandler();
    const respondWith = vi.fn();
    fetchListener({
      request: new Request("https://qa.example.test/api/orders", { method: "POST" }),
      respondWith,
    });
    expect(respondWith).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("uses only the offline shell as a navigation fallback without storing login HTML", async () => {
    const { fetchListener, fetchMock, cacheMatch } = workerFetchHandler();
    const offlineResponse = new Response("offline", { status: 200 });
    fetchMock.mockRejectedValue(new Error("offline"));
    cacheMatch.mockResolvedValue(offlineResponse);
    const respondWith = vi.fn();
    const request = new Request("https://qa.example.test/login");
    Object.defineProperty(request, "mode", { value: "navigate" });
    fetchListener({ request, respondWith });
    expect(respondWith).toHaveBeenCalledOnce();
    await expect(respondWith.mock.calls[0][0]).resolves.toBe(offlineResponse);
    expect(cacheMatch).toHaveBeenCalledWith("/offline");
    expect(cacheMatch).not.toHaveBeenCalledWith(request);
  });
});
