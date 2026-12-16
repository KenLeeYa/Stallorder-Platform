"use client";

import Script from "next/script";
import { useEffect, useMemo, useRef, useState } from "react";
import { Printer, TriangleAlert } from "lucide-react";
import { useOperationsLocale } from "@/components/operations-locale";
import { csrfHeaders } from "@/lib/csrf-client";
import {
  bindPrintTimingPilot, createPrintTimingPilot, printTimingFor, printTimingSpan,
  type BridgeTiming, type CheckoutTrace,
} from "@/lib/print-timing-pilot-client";
import { reportStarWebPrntFailure } from "@/lib/star-webprnt-diagnostics";
import type { PrintQueueCommandResponse } from "@/lib/print-center-types";
import type { getAutoPrintState } from "@/lib/print-queue";
import {
  detectStarWebPrntEnvironment,
  isStarWebPrntSdkReady,
  openStarCashDrawer,
  printWithStarWebPrnt,
  probeStarWebPrnt,
  StarWebPrntError,
  STAR_WEBPRNT_SDK_LOAD_TIMEOUT_MS,
  withStarWebPrntDiagnostics,
} from "@/lib/star-webprnt-client";

type AgentState = Awaited<ReturnType<typeof getAutoPrintState>>;
type AgentPrinter = AgentState["printers"][number];

const maxAutomaticBatch = 5;
const printQueueChangedEvent = "stallorder:print-queue-changed";

export function notifyStaffPrintQueueChanged(stallSlug: string, trace?: CheckoutTrace) {
  if (trace) printTimingFor(stallSlug)?.notify(trace);
  window.dispatchEvent(new CustomEvent(printQueueChangedEvent, { detail: stallSlug }));
}

const cashEvent = "stallorder:cash-payment-completed";
export function notifyStaffCashPayment(stallSlug: string, trace?: CheckoutTrace) {
  window.dispatchEvent(trace ? new CustomEvent(cashEvent, { detail: { stallSlug, trace } }) : new Event(cashEvent));
}

type AgentStatus = "CHECKING" | "READY" | "CONNECTED_NO_RULE" | "UNSUPPORTED" | "NOT_CONFIGURED" | "ERROR";
export type StaffAutoPrintState = { stallSlug: string; status: AgentStatus; detail: string };

export function StaffAutoPrintAgent({ stallSlug, onStatusChange, printTimingUntil, appVersion = "web" }: {
  stallSlug: string;
  onStatusChange?: (state: StaffAutoPrintState) => void;
  printTimingUntil?: number;
  appVersion?: string;
}) {
  const { t } = useOperationsLocale();
  const [environment, setEnvironment] = useState<ReturnType<typeof detectStarWebPrntEnvironment> | null>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [status, setStatus] = useState<AgentStatus>("CHECKING");
  const [detail, setDetail] = useState("");
  const busyRef = useRef(false);
  const activePrinterRef = useRef<AgentPrinter | null>(null);
  const pilot = useMemo(() => printTimingUntil ? createPrintTimingPilot(stallSlug, printTimingUntil, appVersion) : undefined,
    [stallSlug, printTimingUntil, appVersion]);
  useEffect(() => pilot ? bindPrintTimingPilot(pilot) : undefined, [pilot]);

  useEffect(() => {
    onStatusChange?.({ stallSlug, status, detail });
  }, [stallSlug, status, detail, onStatusChange]);

  useEffect(() => {
    const detectEnvironment = window.setTimeout(() => {
      const detected = detectStarWebPrntEnvironment(window.navigator.userAgent);
      setEnvironment(detected);
      if (detected === "STAR_WEBPRNT") {
        setScriptReady(isStarWebPrntSdkReady());
      } else {
        setStatus("UNSUPPORTED");
        setDetail(detected === "IOS_SAFARI"
          ? t("print.bluetooth.safariBlocked")
          : t("print.bluetooth.starBrowserRequired"));
      }
    }, 0);
    return () => window.clearTimeout(detectEnvironment);
  }, [t]);

  useEffect(() => {
    if (environment !== "STAR_WEBPRNT" || scriptReady) return;
    const watchdog = window.setTimeout(() => {
      const ready = isStarWebPrntSdkReady();
      setScriptReady(ready);
      if (!ready) {
        setStatus("ERROR");
        setDetail(t("print.bluetooth.bridgeFailed"));
      }
    }, STAR_WEBPRNT_SDK_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(watchdog);
  }, [environment, scriptReady, t]);

  useEffect(() => {
    if (environment !== "STAR_WEBPRNT" || !scriptReady) return;
    let disposed = false;
    let refreshRequested = false;
    let snapshotRequest: AbortController | null = null;

    async function runAgent(batchSize = 1) {
      if (busyRef.current || disposed || document.hidden) return;
      busyRef.current = true;
      const attempt = pilot?.attempt(refreshRequested);
      const checkoutPrinter = refreshRequested || batchSize > 1 ? activePrinterRef.current : null;
      let continueBatch = false;
      refreshRequested = false;
      let claimedJobId: string | null = null;
      let selectedPrinter: AgentPrinter | null = null;
      async function claimFromQueue() {
        const controller = new AbortController();
        snapshotRequest = controller;
        let refreshed;
        try {
          refreshed = await observe("refresh", (details) =>
            postPrintCommand(stallSlug, { operation: "REFRESH" }, controller.signal, details));
        } catch (error) {
          if (controller.signal.aborted) return null;
          throw error;
        } finally {
          snapshotRequest = null;
        }
        if (disposed || controller.signal.aborted) return null;
        const printer = selectAutomaticPrinter(refreshed.state, stallSlug);
        selectedPrinter = printer;
        if (!printer) {
          activePrinterRef.current = null;
          setStatus("NOT_CONFIGURED");
          setDetail(t("print.agent.noPrinter"));
          return null;
        }

        await observe("probe", (_, bridge) => probeStarWebPrnt(undefined, bridge));
        if (disposed || document.visibilityState === "hidden") {
          pilot?.record(attempt, "agent_hidden", { outcome: "cancelled" });
          return null;
        }
        activePrinterRef.current = printer;
        window.localStorage.setItem(`stallorder_printer_${stallSlug}`, printer.id);
        const automatic = hasAutomaticPrintRule(refreshed.state, printer.id);
        const pending = [...refreshed.state.jobs].reverse().filter((candidate) => (
          candidate.status === "PENDING"
          && candidate.printRule?.autoPrint
          && (!candidate.printer || candidate.printer.id === printer.id)
        ));
        const job = automatic && pending[0];
        if (!job) {
          await postPrintCommand(stallSlug, { operation: "HEARTBEAT", printerId: printer.id });
        }
        if (!automatic) {
          setStatus("CONNECTED_NO_RULE");
          setDetail(t("print.agent.noAutoRule"));
          return null;
        }
        setStatus("READY");
        setDetail(t("print.device.detected", { printer: printer.name }));
        if (!job) return null;
        if (attempt) attempt.path = "CLAIM";
        const claimed = await observe("claim", (details) =>
          postPrintCommand<Pick<PrintQueueCommandResponse, "printPayload">>(stallSlug, {
            operation: "CLAIM", jobId: job.id, printerId: printer.id,
          }, undefined, details));
        return { entityId: job.id, printPayload: claimed.printPayload, hasMore: pending.length > 1 };
      }

      function observe<T>(stage: Parameters<typeof printTimingSpan>[2],
        fn: (diagnostics?: PrintCommandTiming, bridge?: BridgeTiming) => Promise<T>) {
        const span = printTimingSpan(pilot, attempt, stage);
        if (!span) return fn();
        const diagnostics = stage === "claim" && attempt && pilot ? {
          nonce: pilot.nonce,
          response: (response: Response, noJob: boolean) => pilot.match(attempt, response, noJob),
        } : undefined;
        return timed(span, () => fn(diagnostics, span.bridgeTiming));
      }

      try {
        let claimed;
        if (checkoutPrinter) {
          selectedPrinter = checkoutPrinter;
          if (attempt) attempt.path = "CLAIM_NEXT";
          await observe("probe", (_, bridge) => probeStarWebPrnt(undefined, bridge));
          if (disposed || document.hidden) {
            pilot?.record(attempt, "agent_hidden", { outcome: "cancelled" });
            return;
          }
          claimed = await observe("claim", (details) =>
            postPrintCommand<{ entityId: string | null; hasMore?: boolean; printPayload?: PrintQueueCommandResponse["printPayload"] }>(
              stallSlug, { operation: "CLAIM_NEXT", printerId: checkoutPrinter.id }, undefined, details,
            ));
        } else {
          claimed = await claimFromQueue();
        }
        if (!claimed?.entityId) {
          pilot?.record(attempt, "agent_end", { outcome: "none" });
          return;
        }
        claimedJobId = claimed.entityId;
        if (!claimed.printPayload) throw new Error(t("print.bluetooth.payloadMissing"));
        const payload = claimed.printPayload;
        await observe("send", (_, bridge) => printWithStarWebPrnt(payload.dataBase64, undefined, bridge));
        claimedJobId = null;
        try {
          await observe("ack_success", () => postPrintCommand(stallSlug, { operation: "SUCCESS", jobId: claimed.entityId }));
        } catch {
          setStatus("ERROR");
          refreshRequested = false;
          setDetail(t("print.bluetooth.statusUnknown"));
          return;
        }
        continueBatch = claimed.hasMore === true && batchSize < maxAutomaticBatch;
        setDetail(t("print.agent.printed"));
      } catch (error) {
        refreshRequested = false;
        activePrinterRef.current = null;
        if (selectedPrinter) reportStarWebPrntFailure(stallSlug, selectedPrinter.id, claimedJobId ? "PRINT" : "PROBE", error);
        if (claimedJobId) {
          try {
            await observe("ack_fail", () => postPrintCommand(stallSlug, {
              operation: "FAIL", jobId: claimedJobId, error: printAgentError(t, error),
            }));
          } catch {
            // The server lease will mark an unknown result if recording also fails.
          }
        }
        setStatus("ERROR");
        setDetail(printAgentError(t, error));
      } finally {
        busyRef.current = false;
        if (!disposed && !document.hidden) {
          if (continueBatch) void runAgent(batchSize + 1);
          else if (refreshRequested) void runAgent();
        }
      }
    }

    function handleQueueChanged(event: Event) {
      if ((event as CustomEvent<string>).detail !== stallSlug) return;
      refreshRequested = true;
      if (activePrinterRef.current) snapshotRequest?.abort();
      void runAgent();
    }

    function onVisibility() {
      if (!document.hidden) pilot?.woke("visibility_return");
      void runAgent();
    }
    function onPageShow() {
      pilot?.woke("pageshow");
      void runAgent();
    }
    void runAgent();
    const timer = window.setInterval(() => void runAgent(), 5_000);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener(printQueueChangedEvent, handleQueueChanged);
    return () => {
      disposed = true;
      snapshotRequest?.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener(printQueueChangedEvent, handleQueueChanged);
    };
  }, [environment, scriptReady, stallSlug, t, pilot]);

  useEffect(() => {
    async function handleCashPayment(event: Event) {
      const timingEvent = (event as CustomEvent<{ stallSlug: string; trace: CheckoutTrace }>).detail;
      const trace = timingEvent?.stallSlug === stallSlug ? timingEvent?.trace : undefined;
      let printer = activePrinterRef.current;
      if (!printer && environment === "STAR_WEBPRNT" && scriptReady) {
        try {
          const refreshed = await postPrintCommand(stallSlug, { operation: "REFRESH" });
          printer = selectAutomaticPrinter(refreshed.state, stallSlug);
          if (printer) {
            const span = printTimingSpan(pilot, trace, "drawer_probe");
            if (span) await timed(span, () => probeStarWebPrnt(undefined, span.bridgeTiming));
            else await probeStarWebPrnt();
            activePrinterRef.current = printer;
          }
        } catch (error) {
          setStatus("ERROR");
          setDetail(printAgentError(t, error));
          return;
        }
      }
      if (!printer?.openCashDrawerOnCashPayment) {
        pilot?.record(trace, "drawer_not_applicable", { outcome: "not_applicable" });
        return;
      }
      try {
        const span = printTimingSpan(pilot, trace, "drawer");
        if (span) await timed(span, () => openStarCashDrawer(undefined, span.bridgeTiming));
        else await openStarCashDrawer();
        setDetail(t("print.drawer.opened"));
      } catch (error) {
        activePrinterRef.current = null;
        reportStarWebPrntFailure(stallSlug, printer.id, "DRAWER", error);
        setStatus("ERROR");
        setDetail(printAgentError(t, error));
      }
    }
    window.addEventListener(cashEvent, handleCashPayment);
    return () => window.removeEventListener(cashEvent, handleCashPayment);
  }, [environment, scriptReady, stallSlug, t, pilot]);

  return <>
    {pilot && environment === "STAR_WEBPRNT" ? <PrintTimingPilotControls pilot={pilot} /> : null}
    {environment === "STAR_WEBPRNT" ? <Script
      src="/vendor/star-webprnt/StarWebPrintTrader-1.2.0.js"
      strategy="afterInteractive"
      integrity="sha256-0CXgr7eC9MfHOAgmVuwbMSnHbU6onTIP4w86ORtm9UQ="
      crossOrigin="anonymous"
      onReady={() => {
        const ready = isStarWebPrntSdkReady();
        setScriptReady(ready);
        if (!ready) {
          setStatus("ERROR");
          setDetail(t("print.bluetooth.bridgeFailed"));
        }
      }}
      onError={() => {
        setScriptReady(false);
        setStatus("ERROR");
        setDetail(t("print.bluetooth.bridgeFailed"));
      }}
    /> : null}
    <p
      id={`staff-printer-status-${stallSlug}`}
      data-testid="staff-printer-status"
      role="status"
      className={status === "READY" || status === "CHECKING" ? "sr-only" : "mt-2 flex min-h-8 items-center gap-2 border-y border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-950 print:hidden"}
    >
      {status === "READY" || status === "CHECKING" ? <Printer className="h-4 w-4 shrink-0" /> : <TriangleAlert className="h-4 w-4 shrink-0" />}
      <span>{detail || t("print.agent.checking")}</span>
    </p>
  </>;
}

function PrintTimingPilotControls({ pilot }: { pilot: ReturnType<typeof createPrintTimingPilot> }) {
  const [state, setState] = useState({ active: false, lastRef: "", hasRows: false, eligible: true });
  const [unavailable, setUnavailable] = useState(false);
  const refresh = () => setState({ active: pilot.isActive(), lastRef: pilot.lastRef(), hasRows: pilot.hasRows(), eligible: pilot.isEligible() });
  useEffect(() => {
    const timer = window.setInterval(() => {
      setState({ active: pilot.isActive(), lastRef: pilot.lastRef(), hasRows: pilot.hasRows(), eligible: pilot.isEligible() });
    }, 1_000);
    return () => window.clearInterval(timer);
  }, [pilot]);
  function download() {
    const csv = pilot.csv();
    if (!csv) return;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "Print_Timing_Pilot.csv";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  if (!state.eligible) return null;
  return <section aria-label="Print timing pilot" className="flex flex-wrap items-center gap-2 border-y px-2 py-1 text-xs print:hidden">
    <button type="button" className="rounded border px-2 py-1"
      onClick={() => {
        if (pilot.isActive()) pilot.stop();
        else setUnavailable(!pilot.start());
        refresh();
      }}>
      {state.active ? "停止列印計時" : "開始列印計時"}
    </button>
    {state.hasRows && <button type="button" className="rounded border px-2 py-1" onClick={download}>匯出列印計時 CSV</button>}
    {unavailable && <span role="status">此瀏覽器無法開始匿名計時。</span>}
    {state.lastRef && <output aria-label="最近配對短碼">{state.lastRef}</output>}
  </section>;
}

function selectAutomaticPrinter(state: AgentState, stallSlug: string) {
  const candidates = state.printers.filter((printer) => (
    printer.isEnabled
    && printer.autoDetectEnabled
    && printer.connectionType === "WEBPRNT_BLUETOOTH"
  ));
  const savedId = window.localStorage.getItem(`stallorder_printer_${stallSlug}`);
  return candidates.find((printer) => printer.id === savedId) ?? candidates[0] ?? null;
}

export function hasAutomaticPrintRule(state: Pick<AgentState, "rules">, printerId: string) {
  return state.rules.some((rule) => (
    rule.printerId === printerId
    && rule.isEnabled
    && rule.autoPrint
  ));
}

type PrintCommandTiming = { nonce: string; response: (response: Response, noJob: boolean) => void };
async function postPrintCommand<T = {state: AgentState}>(
  stallSlug: string, command: Record<string, unknown>, signal?: AbortSignal, timing?: PrintCommandTiming,
) {
  const headers: Record<string, string> = csrfHeaders();
  if (command.operation === "REFRESH") headers["x-print-response"] = "agent";
  if (command.operation === "CLAIM") headers["x-print-response"] = "ticket";
  if (timing?.nonce) headers["x-print-timing-nonce"] = timing.nonce;
  if (["HEARTBEAT", "SUCCESS", "FAIL"].includes(String(command.operation))) headers["x-print-response"] = "ack";
  const response = await fetch(`/api/stalls/${stallSlug}/print-jobs`, {
    method: "POST",
    signal,
    headers,
    body: JSON.stringify(command),
  });
  const payload = await response.json() as T & { error?: string; entityId?: string | null };
  // Ignore any diagnostic processing error; the ticket is independent of the pilot.
  try { timing?.response(response, payload.entityId === null); } catch { /* diagnostic only */ }
  if (!response.ok) throw new Error(payload.error ?? "PRINT_AGENT_REQUEST_FAILED");
  return payload;
}

function timed<T>(span: NonNullable<ReturnType<typeof printTimingSpan>>, fn: () => Promise<T>) {
  return fn().then(
    (value) => { span.finish("ok"); return value; },
    (error: unknown) => {
      span.finish(error instanceof StarWebPrntError && error.code === "TIMEOUT" ? "timeout"
        : error instanceof StarWebPrntError && error.code === "BRIDGE_UNRESPONSIVE" ? "unresponsive"
          : error instanceof Error && error.name === "AbortError" ? "cancelled" : "error");
      throw error;
    },
  );
}

function printAgentError(t: ReturnType<typeof useOperationsLocale>["t"], error: unknown) {
  return withStarWebPrntDiagnostics(translatedPrintAgentError(t, error), error);
}

function translatedPrintAgentError(t: ReturnType<typeof useOperationsLocale>["t"], error: unknown) {
  if (!(error instanceof StarWebPrntError)) {
    return error instanceof Error ? error.message : t("print.bluetooth.error.connection");
  }
  if (error.code === "PAPER_END") return t("print.bluetooth.error.paperEnd");
  if (error.code === "COVER_OPEN") return t("print.bluetooth.error.coverOpen");
  if (error.code === "OFFLINE") return t("print.bluetooth.error.offline");
  if (error.code === "PRINT_REJECTED") return t("print.bluetooth.error.rejected");
  if (error.code === "PRINTER_BUSY") return t("print.bluetooth.error.busy");
  if (error.code === "BRIDGE_UNRESPONSIVE") return t("print.bluetooth.error.bridgeUnresponsive");
  if (error.code === "TIMEOUT") return t("print.bluetooth.error.timeout");
  if (["CUTTER_ERROR", "ROLL_POSITION_ERROR", "HIGH_TEMPERATURE", "NON_RECOVERABLE"].includes(error.code)) {
    return t("print.bluetooth.error.hardware");
  }
  return t("print.bluetooth.error.connection");
}
