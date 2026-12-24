import { expect, it } from "vitest";
import { transition, type LinePayState } from "./line-pay";

const transactionId = "9223372036854775807";
const requested: LinePayState = { status: "requested", transactionId };

it("does not lose a paid transaction when a refund is rejected", () => {
  const paid: LinePayState = { status: "paid", transactionId };
  const pending = transition(paid, { type: "refund" });
  expect(transition(transition(pending, { type: "reconcile" }), { type: "failed" })).toEqual(paid);
  expect(() => transition(pending, { type: "refund" })).toThrow();
});

it("can reconcile a request before an ID is known and rejects empty IDs", () => {
  const state = transition({ status: "requesting" }, { type: "reconcile" });
  expect(() => transition(state, { type: "requested", transactionId: "" })).toThrow();
  expect(transition(state, { type: "requested", transactionId })).toEqual(requested);
});

it("preserves the exact transaction ID from request through refund", () => {
  const pending = transition({ status: "idle" }, { type: "request" });
  expect(transition(pending, { type: "requested", transactionId })).toEqual(requested);
  const confirming = transition(requested, { type: "confirm" });
  const paid = transition(confirming, { type: "confirmed" });
  expect(paid).toEqual({ status: "paid", transactionId });
  const refunding = transition(paid, { type: "refund" });
  expect(transition(refunding, { type: "refunded" })).toEqual({ status: "refunded", transactionId });
  expect(() => transition(paid, { type: "confirm" })).toThrow();
  expect(() => transition(requested, { type: "refund" })).toThrow();
});

it("requires reconciliation after ambiguous outcomes without replaying the operation", () => {
  const unknown = transition(transition(requested, { type: "confirm" }), { type: "reconcile" });
  expect(unknown.status).toBe("reconciling");
  expect(() => transition(unknown, { type: "confirm" })).toThrow();
  expect(transition(unknown, { type: "confirmed" })).toEqual({ status: "paid", transactionId });
  expect(() => transition(unknown, { type: "refunded" })).toThrow();
});
