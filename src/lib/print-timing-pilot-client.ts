"use client";

type Payment = "CASH" | "OTHER";
type Stage =
  | "checkout_submit" | "checkout_success" | "notify" | "agent_start" | "agent_hidden"
  | "refresh" | "probe" | "drawer_probe" | "drawer" | "claim" | "send" | "ack_success" | "ack_fail"
  | "claim_match" | "agent_end" | "drawer_not_applicable";
type Outcome = "ok" | "error" | "timeout" | "unresponsive" | "none" | "cancelled" | "not_applicable";
export type BridgeTiming = (stage: "bridge_slot" | "native_send" | "native_callback") => void;
type Wake = "steady" | "first_use" | "visibility_return" | "pageshow";
type ClaimPath = "CLAIM" | "CLAIM_NEXT";
const serverStages = ["auth", "feature", "txn", "txn_body", "payload", "audit", "total"] as const;
type ServerStage = typeof serverStages[number];
const maxRows = 4000;
const linkWindowMs = 120_000;
const versionOrBlank = (value: string | null) => value && /^(?:[\da-f]{7,40}|web)$/i.test(value) ? value : "";

export type CheckoutTrace = { id: string; start: number; payment: Payment; generation: number };
type Attempt = { id: string; start: number; trigger?: CheckoutTrace; wake: Wake; path?: ClaimPath; generation: number };
type Subject = CheckoutTrace | Attempt;
type Values = {
  outcome?: Outcome; duration?: number; bridgeWait?: number; bridgeSetup?: number; native?: number;
  apiVersion?: string; claimCase?: "matched" | "older_or_other" | "unmatched" | "ambiguous" | "no_job";
  copies?: number; attemptNo?: number; reprint?: boolean; server?: Partial<Record<ServerStage, number>>;
};
const fields = [
  "checkout_ref", "attempt_ref", "trigger_ref", "payment", "wake", "claim_path", "stage", "outcome", "elapsed_ms",
  "duration_ms", "bridge_wait_ms", "bridge_setup_ms", "native_ms", "claim_match", "expected_copies", "attempt_number",
  "reprint", "page_revision", "api_revision",
  ...serverStages.map((stage) => `server_${stage}_ms`),
];

function round(value: number | undefined) {
  return value === undefined || !Number.isFinite(value) || value < 0 ? "" : value.toFixed(1);
}

export function createPrintTimingPilot(stall: string, until: number, version: string) {
  let enabled = false;
  let nonce = "";
  let key: Promise<CryptoKey | null> | undefined;
  let rows: Array<Array<string | number>> = [];
  let generation = 0;
  let links: Array<{ trace: CheckoutTrace; tags: Promise<string[]> }> = [];
  let pending: { trace: CheckoutTrace; at: number } | undefined;
  let lastMatched = "";
  let wake: Wake = "first_use";
  const pageRevision = versionOrBlank(version);
  function canUse() {
    if (Date.now() < until) return true;
    enabled = false;
    nonce = "";
    key = undefined;
    rows = [];
    links = [];
    pending = undefined;
    lastMatched = "";
    return false;
  }
  function record(subject: Subject | undefined, stage: Stage, values: Values = {}, matched?: CheckoutTrace) {
    if (!subject || !canUse() || !enabled || subject.generation !== generation) return;
    const attempt = "wake" in subject ? subject : undefined;
    const checkout = "payment" in subject ? subject : matched;
    if (rows.length >= maxRows) return;
    rows.push([
      checkout?.id ?? "", attempt?.id ?? "", attempt?.trigger?.id ?? "", checkout?.payment ?? "",
      attempt?.wake ?? "", attempt?.path ?? "", stage, values.outcome ?? "",
      round(performance.now() - subject.start), round(values.duration), round(values.bridgeWait), round(values.bridgeSetup),
      round(values.native), values.claimCase ?? "", values.copies ?? "", values.attemptNo ?? "",
      values.reprint === undefined ? "" : Number(values.reprint), pageRevision, versionOrBlank(values.apiVersion ?? null),
      ...serverStages.map((name) => round(values.server?.[name])),
    ]);
  }
  function prune() {
    links = links.filter(({ trace }) => performance.now() - trace.start < linkWindowMs);
  }
  return {
    stall,
    isEligible: canUse,
    get nonce() { return canUse() && enabled ? nonce : ""; },
    isActive: () => canUse() && enabled,
    hasRows: () => canUse() && rows.length > 0,
    lastRef: () => canUse() ? lastMatched : "",
    start() {
      if (!canUse() || enabled || !globalThis.crypto?.randomUUID || !globalThis.crypto?.subtle) return false;
      nonce = crypto.randomUUID();
      key = crypto.subtle.importKey("raw", new TextEncoder().encode(nonce), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
        .catch(() => null);
      generation++;
      enabled = true;
      return true;
    },
    stop() {
      generation++;
      enabled = false;
      nonce = "";
      key = undefined;
      links = [];
      pending = undefined;
    },
    csv() {
      if (!canUse() || !rows.length) return "";
      // All values are enum literals, validated revisions, random UUIDs or numbers.
      return fields.join(",") + "\r\n" + rows.map((row) => row.join(",")).join("\r\n") + "\r\n";
    },
    begin(payment: Payment): CheckoutTrace | undefined {
      if (!canUse() || !enabled) return;
      const trace = { id: crypto.randomUUID(), start: performance.now(), payment, generation };
      record(trace, "checkout_submit");
      return trace;
    },
    success(trace: CheckoutTrace | undefined, orderIds: string[]) {
      const signingKey = key;
      if (!trace || trace.generation !== generation || !canUse() || !enabled || !signingKey) return;
      prune();
      // Keep only short-lived tags. Raw IDs never go into a header, CSV or retained sample.
      const inputs = orderIds.map((id) => new TextEncoder().encode(id));
      const tags = signingKey.then(async (hmacKey) => {
        if (!hmacKey) return [];
        return Promise.all(inputs.map(async (bytes) => {
          const signature = await crypto.subtle.sign("HMAC", hmacKey, bytes);
          return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
        }));
      }).catch(() => []);
      links.push({ trace, tags });
      if (links.length > 64) links.shift();
      record(trace, "checkout_success");
    },
    notify(trace: CheckoutTrace | undefined) {
      if (!trace || trace.generation !== generation || !canUse() || !enabled) return;
      pending = { trace, at: performance.now() };
      record(trace, "notify");
    },
    woke(reason: Wake) {
      if (canUse() && enabled) wake = reason;
    },
    attempt(triggered: boolean): Attempt | undefined {
      if (!canUse() || !enabled) return;
      const start = performance.now();
      if (!triggered && wake === "steady" && !links.some(({ trace }) => start - trace.start < 20_000)) return;
      const notification = triggered && pending && start - pending.at < linkWindowMs ? pending : undefined;
      if (triggered) pending = undefined;
      const attempt = { id: crypto.randomUUID(), start, trigger: notification?.trace, wake, generation };
      wake = "steady";
      record(attempt, "agent_start", { duration: notification ? start - notification.at : undefined });
      return attempt;
    },
    record,
    match(attempt: Attempt, response: Response, noJob: boolean) {
      if (!canUse() || !enabled || attempt.generation !== generation) return;
      const server: Values["server"] = {};
      for (const entry of response.headers.get("server-timing")?.split(/,\s*/) ?? []) {
        const match = /^print_([a-z_]+);dur=(\d+(?:\.\d+)?)$/.exec(entry);
        if (match && serverStages.includes(match[1] as ServerStage)) server[match[1] as ServerStage] = Number(match[2]);
      }
      const apiVersion = response.headers.get("x-print-timing-version") ?? "";
      const match = /^([a-f0-9]{64}|-),(\d{1,4}),(\d{1,4}),([01])$/.exec(response.headers.get("x-print-timing-job") ?? "");
      const values: Values = {
        server, apiVersion, claimCase: noJob ? "no_job" : "unmatched",
        ...(match ? { copies: Number(match[2]), attemptNo: Number(match[3]), reprint: match[4] === "1" } : {}),
      };
      if (!match || match[1] === "-" || !key) { record(attempt, "claim_match", values); return; }
      prune();
      // Correlation never blocks delivery of a ticket to the native printer.
      void Promise.all(links.map(async ({ trace, tags }) =>
        (await tags).includes(match[1]) ? trace : undefined)).then((byTrace) => {
        if (attempt.generation !== generation || !canUse() || !enabled) return;
        const found = byTrace.filter((trace) => Boolean(trace));
        const matched = found.length === 1 ? found[0] : undefined;
        values.claimCase = found.length > 1 ? "ambiguous"
          : attempt.trigger && matched?.id !== attempt.trigger.id ? "older_or_other"
            : matched ? "matched" : "unmatched";
        if (matched) lastMatched = matched.id.slice(0, 8);
        record(attempt, "claim_match", values, matched);
      }).catch(() => {
        record(attempt, "claim_match", values);
      });
    },
  };
}

export type PrintTimingPilot = ReturnType<typeof createPrintTimingPilot>;
export type PrintAttempt = NonNullable<ReturnType<PrintTimingPilot["attempt"]>>;
let current: PrintTimingPilot | undefined;
export function bindPrintTimingPilot(pilot: PrintTimingPilot) {
  current = pilot;
  return () => {
    pilot.stop();
    if (current === pilot) current = undefined;
  };
}
export function printTimingFor(stall: string) {
  return current?.stall === stall && current.isActive() ? current : undefined;
}

export function printTimingSpan(pilot: PrintTimingPilot | undefined, subject: Subject | undefined, stage: Stage) {
  if (!pilot || !subject || !pilot.isActive()) return;
  const start = performance.now();
  let bridgeSlot: number | undefined;
  let send: number | undefined;
  let callback: number | undefined;
  return {
    bridgeTiming: ((point) => {
      if (point === "bridge_slot") bridgeSlot = performance.now();
      else if (point === "native_send") send = performance.now();
      else callback = performance.now();
    }) satisfies BridgeTiming,
    finish(outcome: Outcome) {
      pilot.record(subject, stage, {
        outcome, duration: performance.now() - start,
        ...(bridgeSlot !== undefined ? { bridgeWait: bridgeSlot - start } : {}),
        ...(send !== undefined && bridgeSlot !== undefined ? { bridgeSetup: send - bridgeSlot } : {}),
        ...(send !== undefined && callback !== undefined ? { native: callback - send } : {}),
      });
    },
  };
}
