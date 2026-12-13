import { afterEach, describe, expect, it, vi } from "vitest";
import { pilotScopeUntil, claimPilot } from "@/server/printing/print-timing-pilot";
import { createPrintTimingPilot } from "@/lib/print-timing-pilot-client";

const now = Date.now();
const until = new Date(now + 60_000).toISOString();
const config = { PRINT_TIMING_PILOT: "true", PRINT_TIMING_PILOT_STALL: "qa", PRINT_TIMING_PILOT_UNTIL: until };
const nonce = "2de857ff-363b-4a0d-9578-d11e1479ff02";

describe("print timing gate", () => {
  it("denies absent/expired/overlong flags, wrong stall or missing permissions", () => {
    expect(pilotScopeUntil("qa", true, {}, now)).toBeUndefined();
    expect(pilotScopeUntil("other", true, config, now)).toBeUndefined();
    expect(pilotScopeUntil("qa", false, config, now)).toBeUndefined();
    expect(pilotScopeUntil("qa", true, config, now + 60_000)).toBeUndefined();
    expect(pilotScopeUntil("qa", true, { ...config, PRINT_TIMING_PILOT_UNTIL: new Date(now + 49 * 3600_000).toISOString() }, now)).toBeUndefined();
    expect(pilotScopeUntil("qa", true, config, now)).toBe(Date.parse(until));
  });

  it("adds only anonymous claim metadata and bounded timing, without changing the body", () => {
    const probe = new Request("https://example.test", { headers: { "x-print-timing-nonce": nonce } });
    expect(claimPilot(probe, "qa", true, undefined, {})).toBeUndefined();
    const pilot = claimPilot(probe, "qa", true, performance.now(), config)!;
    pilot.job({ orderId: "private-order-id", copies: 3, attemptCount: 1, reprintOfId: null });
    const response = pilot.finish(new Response("original"));
    expect(response.headers.get("x-print-timing-job")).toMatch(/^[a-f0-9]{64},3,2,0$/);
    expect(response.headers.get("server-timing")).toContain("print_total;dur=");
    expect(JSON.stringify([...response.headers])).not.toContain("private-order-id");
    return expect(response.text()).resolves.toBe("original");
  });
});

afterEach(() => vi.useRealTimers());
describe("print timing recording", () => {
  it("does nothing without a local opt-in, records anonymous rows after start, then expires", () => {
    vi.useFakeTimers({ now });
    const pilot = createPrintTimingPilot("qa", Date.parse(until), "web");
    expect(pilot.begin("CASH")).toBeUndefined();
    expect(pilot.csv()).toBe("");
    pilot.start();
    const trace = pilot.begin("CASH")!;
    expect(trace.id).toMatch(/^[\da-f-]{36}$/);
    pilot.success(trace, ["private-order-id"]);
    const csv = pilot.csv();
    expect(csv).toContain("checkout_success");
    expect(csv).not.toContain("private-order-id");
    expect(csv).not.toContain(pilot.nonce);
    pilot.stop();
    const stopped = pilot.csv();
    expect(pilot.begin("OTHER")).toBeUndefined();
    expect(pilot.csv()).toBe(stopped);
    vi.advanceTimersByTime(60_000);
    expect(pilot.csv()).toBe("");
  });
});
