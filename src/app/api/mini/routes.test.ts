import { afterEach, expect, it, vi } from "vitest";
import { POST as challenge } from "./auth/challenge/route";
import { POST as exchange } from "./auth/exchange/route";
import { POST as handoff } from "./cart-handoff/route";
import * as member from "./member/route";
import { POST as friendship } from "./member/friendship/route";
import * as orders from "./orders/route";
import { POST as claim } from "./orders/claim/route";
import { GET as link, POST as bind, DELETE as revoke } from "./oa-link/route";

afterEach(() => vi.unstubAllEnvs());

const unsupported = [challenge, exchange, handoff, member.POST, member.PATCH,
  friendship, orders.POST, claim, link, bind, revoke];

it("hides every Mini API by default, including member and order reads", async () => {
  vi.stubEnv("LINE_MINIAPP_ENABLED", undefined);
  for (const handle of [...unsupported, orders.GET, member.GET]) {
    const response = handle();
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
});

it("only exposes synthetic guest reads and cannot place orders or change identity", async () => {
  vi.stubEnv("LINE_MINIAPP_ENABLED", "true");
  vi.stubEnv("VERCEL_ENV", "development");
  expect(await orders.GET().json()).toEqual({ orders: [], hasMore: false });
  expect(await member.GET().json()).toMatchObject({ member: null, friendship: "UNKNOWN" });
  for (const handle of unsupported) {
    const response = handle();
    expect(response.status).toBe(501);
    expect(response.headers.has("set-cookie")).toBe(false);
  }
});

it("stays disabled on Production even with the demo flag", () => {
  vi.stubEnv("LINE_MINIAPP_ENABLED", "true");
  vi.stubEnv("VERCEL_ENV", "production");
  expect(orders.GET().status).toBe(404);
});
