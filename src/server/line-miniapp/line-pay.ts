// Future adapters must persist an operation key before dispatch. Reuse that
// key on retries and reconcile ambiguous outcomes before any further write.
type Operation = { idempotencyKey: string };
type Transaction = { transactionId: string };
type Pending =
  | { status: "requesting" }
  | ({ status: "confirming" | "refunding" } & Transaction);

export type LinePayState =
  | { status: "idle" | "failed" }
  | Pending
  | ({ status: "requested" | "paid" | "refunded" } & Transaction)
  | { status: "reconciling"; pending: Pending };

type Result = ({ type: "requested" } & Transaction) | { type: "confirmed" | "refunded" | "failed" };
type Event = Result | { type: "request" | "confirm" | "refund" | "reconcile" };

// No provider implementation or checkout registration in P1.
export interface MiniLinePay {
  request(input: Operation & { orderId: string; amountTwd: number }): Promise<Transaction>;
  confirm(input: Operation & Transaction): Promise<void>;
  refund(input: Operation & Transaction): Promise<void>;
  reconcile(input: Operation & { pending: Pending }): Promise<Result | null>;
}

export function transition(state: LinePayState, event: Event): LinePayState {
  const current = state.status === "reconciling" ? state.pending : state;
  switch (current.status) {
    case "idle":
      if (event.type === "request") return { status: "requesting" };
      break;
    case "requested":
      if (event.type === "confirm") return { status: "confirming", transactionId: current.transactionId };
      break;
    case "paid":
      if (event.type === "refund") return { status: "refunding", transactionId: current.transactionId };
      break;
    case "requesting":
    case "confirming":
    case "refunding":
      if (event.type === "reconcile") return { status: "reconciling", pending: current };
      if (event.type === "failed") {
        // Only definitive rejection counts as failure. A rejected refund leaves payment intact.
        return current.status === "refunding"
          ? { status: "paid", transactionId: current.transactionId }
          : { status: "failed" };
      }
      if (current.status === "requesting" && event.type === "requested" && event.transactionId.trim()) {
        return { status: "requested", transactionId: event.transactionId };
      }
      if (current.status === "confirming" && event.type === "confirmed") {
        return { status: "paid", transactionId: current.transactionId };
      }
      if (current.status === "refunding" && event.type === "refunded") {
        return { status: "refunded", transactionId: current.transactionId };
      }
  }
  throw new Error("INVALID_LINE_PAY_TRANSITION");
}
