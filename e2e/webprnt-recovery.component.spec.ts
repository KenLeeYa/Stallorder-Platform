import { test, expect, type Page } from "@playwright/test";
import { build } from "esbuild";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import Papa from "papaparse";

// The native bridge fixture needs Star detection even under the default CI config.
test.use({ userAgent: "webPRNTSupportMessageHandler iPad", serviceWorkers: "block" });

let server: Server;
let origin: string;
const printer = { id: "44444444-4444-4444-8444-444444444444", name: "QA MCP31LB", isEnabled: true, autoDetectEnabled: true,
  connectionType: "WEBPRNT_BLUETOOTH", model: "MCP31LB", paperWidthMm: 58, isOnline: true, lastSeenAt: null,
  openCashDrawerOnCashPayment: false, cloudPrntServerUrl: null };
const state = { printModuleEnabled: true, printers: [printer], rules: [], jobs: [], catalog: [] };

test.beforeAll(async () => {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { MessageTestProvider } from "./src/test/message-test-provider";
      import { PrintQueueBoard } from "./src/components/print-queue-board";
      import { beginDrawerCheckout, StaffAutoPrintAgent, notifyStaffCashPayment, notifyStaffPrintQueueChanged } from "./src/components/staff-auto-print-agent";
      import { printTimingFor } from "./src/lib/print-timing-pilot-client";
      window.qaCheckout = (order, payment) => {
        const pilot = printTimingFor("qa");
        const trace = pilot?.begin(payment);
        pilot?.success(trace, [order]);
        if (payment === "CASH") notifyStaffCashPayment("qa", trace, [order], beginDrawerCheckout("qa"));
        notifyStaffPrintQueueChanged("qa", trace);
      };
      window.qaOffline = () => {
        notifyStaffCashPayment("qa", undefined, [], beginDrawerCheckout("qa"));
        notifyStaffPrintQueueChanged("qa");
      };
      window.qaPrintFirst = () => {
        notifyStaffPrintQueueChanged("qa");
        notifyStaffCashPayment("qa", undefined, ["paid","merged"], beginDrawerCheckout("qa"));
      };
      window.qaBeginCash = () => {
        const context = beginDrawerCheckout("qa", ["paid"]);
        window.qaConfirmCash = () => {
          notifyStaffCashPayment("qa", undefined, ["paid"], context);
          context?.finish();
        };
      };
      const agent = location.pathname === '/agent';
      const state = ${JSON.stringify(state)};
      if (location.search === '?manual') state.printers[0].autoDetectEnabled = false;
      createRoot(document.getElementById('root')).render(<MessageTestProvider initialLocale="zh-TW">
        {agent ? <StaffAutoPrintAgent stallSlug="qa"
          printTimingUntil={location.search === '?pilot' ? Date.now() + 600_000 : undefined} appVersion="1234567" /> : <PrintQueueBoard stall={{slug:'qa',name:'QA',currency:'TWD'}} initialState={state} />}
      </MessageTestProvider>);` },
    bundle: true, write: false, format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "framework-boundaries", setup(builder) {
      builder.onResolve({ filter: /^(next\/script|server-only)$/ }, args => ({ path: args.path, namespace: "qa" }));
      builder.onLoad({ filter: /.*/, namespace: "qa" }, args => ({ loader: "js", contents: args.path === "server-only" ? "" :
        `import {useEffect} from 'react'; export default function Script(p){useEffect(()=>{p.onReady?.()},[]);return null}`,
      resolveDir: process.cwd() }));
    } }],
  });
  const sdk = readFileSync("public/vendor/star-webprnt/StarWebPrintTrader-1.2.0.js");
  server = createServer((request, response) => {
    response.setHeader("Content-Type", request.url?.endsWith(".js") ? "application/javascript" : "text/html; charset=utf-8");
    response.end(request.url === "/sdk.js" ? sdk : request.url === "/app.js" ? bundle.outputFiles[0].contents :
      '<!doctype html><html><body><div id="root"></div><script src="/sdk.js"></script><script src="/app.js"></script></body></html>');
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("LOCAL_HARNESS_ADDRESS_INVALID");
  origin = `http://127.0.0.1:${address.port}`;
});
test.afterAll(async () => { if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); });

async function setup(page: Page, initialMode = "READY", path = "/board", beforeReply?: (command: Record<string, unknown>) => Promise<void>) {
  const commands: Record<string, unknown>[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.install();
  await page.addInitScript(mode => {
    const qa = window as unknown as { qaMode: string; qaNativeSends: string[]; webkit: object; _onFinish: (response: object) => void };
    qa.qaMode = sessionStorage.getItem("qaMode") ?? mode;
    qa.qaNativeSends = [];
    qa.webkit = { messageHandlers: { sendMessageHandler: { postMessage: (raw: string) => {
      qa.qaNativeSends.push(raw);
      if (qa.qaMode === "SILENT" || (qa.qaMode === "SILENT_TICKET" && raw.includes("G0BA"))) return;
      const message = JSON.parse(raw);
      const code = qa.qaMode === "BUSY" ? "2001" : ["READY", "SILENT_TICKET"].includes(qa.qaMode) ? "0" : "1100";
      const status = qa.qaMode === "PAPER_END" ? "0000000000080000" : qa.qaMode === "COVER_OPEN" ? "0000200000000000" : qa.qaMode === "OFFLINE" ? "0000080000000000" : "0000000000000000";
      queueMicrotask(() => qa._onFinish({ url: message.url, htmlCode: 200,
        response: `&lt;success&gt;${["READY", "SILENT_TICKET"].includes(qa.qaMode)}&lt;/success&gt;&lt;code&gt;${code}&lt;/code&gt;&lt;status&gt;${status}&lt;/status&gt;` }));
    } } } };
  }, initialMode);
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const command = route.request().postDataJSON();
    commands.push(command);
    await beforeReply?.(command);
    if (!["REFRESH", "HEARTBEAT", "CLAIM_NEXT", "WEBPRNT_DIAGNOSTIC", "TEST_PRINTER"].includes(command.operation)) throw new Error("UNEXPECTED_QA_COMMAND");
    const current = path.endsWith("?drawer") ? { ...state, printers: [{ ...printer, openCashDrawerOnCashPayment: true }] }
      : path.endsWith("?manual") ? { ...state, printers: [{ ...printer, autoDetectEnabled: false }] } : state;
    await route.fulfill({ json: { state: current, ...(command.operation === "TEST_PRINTER" ? { printPayload: { content: "QA", dataBase64: "G0BA" } } : {}) } });
  });
  // The controlled tests deliberately hold the first print-queue fetch.
  await page.goto(origin + path, { waitUntil: "domcontentloaded" });
  return { commands, errors };
}
async function resume(page: Page, mode: string) {
  await page.evaluate(mode => {
    (window as unknown as { qaMode: string }).qaMode = mode;
    sessionStorage.setItem("qaMode", mode);
    window.dispatchEvent(new Event("pageshow"));
  }, mode);
}

for (const mode of ["auto", "manual"]) test(`print center ${mode} stops heartbeat after a failed overnight resume and recovers on a successful probe`, async ({ page }) => {
  const { commands, errors } = await setup(page, "READY", mode === "manual" ? "/board?manual" : "/board");
  if (mode === "manual") await page.getByRole("button", { name: "測試列印", exact: true }).click();
  await expect.poll(() => commands.filter(command => command.operation === "HEARTBEAT").length).toBeGreaterThan(0);
  await expect(page.getByTestId("webprnt-connection-status")).toHaveClass(/bg-emerald-50/);
  if (mode === "manual") await page.getByRole("dialog").getByRole("button", { name: "我知道了" }).click();
  const before = commands.filter(command => command.operation === "HEARTBEAT").length;
  await resume(page, "PAPER_END");
  await expect(page.getByTestId("webprnt-connection-status")).toContainText("缺紙");
  await expect.poll(() => commands.some(command => command.operation === "WEBPRNT_DIAGNOSTIC" && command.code === "PAPER_END")).toBe(true);
  await page.clock.fastForward(31_000);
  expect(commands.filter(command => command.operation === "HEARTBEAT")).toHaveLength(before);
  await expect(page.getByTestId("webprnt-connection-status")).not.toHaveClass(/bg-emerald-50/);
  await resume(page, "READY");
  if (mode === "manual") await page.getByRole("button", { name: "測試列印", exact: true }).click();
  await page.clock.runFor(100);
  await expect.poll(() => commands.filter(command => command.operation === "HEARTBEAT").length).toBeGreaterThan(before);
  expect(errors).toEqual([]);
});

test("test-print rejection is recorded with the actual Star code, not reported as success", async ({ page }) => {
  const { commands, errors } = await setup(page, "BUSY");
  await expect(page.getByTestId("webprnt-connection-status")).toContainText("其他裝置");
  await page.getByRole("button", { name: "測試列印", exact: true }).click();
  await expect.poll(() => commands.some(command => command.phase === "TEST" && command.traderCode === "2001")).toBe(true);
  expect(commands.some(command => command.operation === "HEARTBEAT")).toBe(false);
  expect(errors).toEqual([]);
});

test("staff native callback loss times out without heartbeat, queued native sends, or automatic reprint", async ({ page }) => {
  const { commands, errors } = await setup(page, "SILENT", "/agent");
  await expect(page.getByTestId("staff-printer-status")).toBeAttached();
  await expect.poll(() => page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends.length)).toBe(1);
  await expect(page.getByTestId("staff-printer-status")).toContainText("逾時", { timeout: 8_000 });
  await resume(page, "READY");
  await expect(page.getByTestId("staff-printer-status")).toContainText("停止後續送印");
  expect(commands.some(command => command.operation === "HEARTBEAT")).toBe(false);
  expect(await page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends.length)).toBe(1);
  await page.reload();
  await expect.poll(() => commands.some(command => command.operation === "HEARTBEAT")).toBe(true);
  await expect(page.getByTestId("staff-printer-status")).toContainText("尚未建立並啟用自動出單規則");
  // A fresh page can probe again; the timed-out operation is never replayed.
  expect(commands.every(command => !["CLAIM", "RETRY", "SUCCESS"].includes(String(command.operation)))).toBe(true);
  expect(errors).toEqual([]);
});

test("checkout wakes only its own print queue, then coalesces requests made during refresh", async ({ page }) => {
  let resolveRefresh!: () => void;
  const heldRefresh = new Promise<void>(resolve => { resolveRefresh = resolve; });
  let refreshes = 0;
  const { commands, errors } = await setup(page, "READY", "/agent", async command => {
    if (command.operation === "REFRESH" && ++refreshes === 1) await heldRefresh;
  });
  const checkout = (stall: string) => page.evaluate(detail => {
    window.dispatchEvent(new CustomEvent("stallorder:print-queue-changed", { detail }));
  }, stall);
  try {
    await expect.poll(() => refreshes).toBe(1);
    await checkout("other-stall");
    await checkout("qa");
    await checkout("qa");
    expect(refreshes).toBe(1);
    resolveRefresh();
    const directClaims = () => commands.filter(command => command.operation === "CLAIM_NEXT").length;
    await expect.poll(directClaims).toBe(1);
    await checkout("other-stall");
    expect(directClaims()).toBe(1);
    await checkout("qa");
    await expect.poll(directClaims).toBe(2);
    expect(refreshes).toBe(1);
    expect(errors).toEqual([]);
  } finally {
    resolveRefresh();
  }
});

test("one paid ticket reaches WebPRNT once without waiting for the next poll", async ({ page }) => {
  const { commands, errors } = await setup(page, "READY", "/agent");
  await expect.poll(() => commands.some(command => command.operation === "HEARTBEAT")).toBe(true);
  const job = { id: "paid-ticket", status: "PENDING", printRule: { autoPrint: true }, printer };
  const operations: string[] = [];
  let claimed = false;
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const { operation, jobId } = route.request().postDataJSON();
    if (operation === "CLAIM_NEXT") {
      operations.push(operation);
      const ticket = claimed ? { entityId: null } : { entityId: job.id, printPayload: { dataBase64: "G0BA" } };
      claimed = true;
      await route.fulfill({ json: ticket });
      return;
    }
    if (jobId === job.id || operation === "REFRESH" || operation === "HEARTBEAT") operations.push(operation);
    await route.fulfill({ json: { state } });
  });
  const started = performance.now();
  await page.evaluate(() => {
    for (let i = 0; i < 2; i++) window.dispatchEvent(new CustomEvent("stallorder:print-queue-changed", { detail: "qa" }));
  });
  await expect.poll(() => operations.includes("SUCCESS"), { timeout: 7_000, intervals: [20] }).toBe(true);
  const elapsed = Math.round(performance.now() - started);
  console.log(`Checkout signal to simulated print acknowledgement: ${elapsed} ms`);
  expect(elapsed).toBeLessThan(2_000);
  expect(operations.slice(0, 2)).toEqual(["CLAIM_NEXT", "SUCCESS"]);
  expect(operations).not.toContain("REFRESH");
  const sends = await page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends);
  expect(sends.filter(request => request.includes("G0BA"))).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("poll prints during checkout but waits for consent and committed SUCCESS before one kick", async ({ page }) => {
  const { commands, errors } = await setup(page, "READY", "/agent?drawer");
  await expect.poll(() => commands.some(c => c.operation === "HEARTBEAT")).toBe(true);
  const operations: string[] = [];
  const sends = () => page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends
    .map(raw => raw.includes("G0BA") ? "ticket" : raw.includes("peripheral") ? "drawer" : "probe")
    .filter(op => op !== "probe"));
  let commit!: () => void;
  const committed = new Promise<void>(resolve => { commit = resolve; });
  let consent: string | undefined;
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const { operation, jobId, drawerOrderId, result } = route.request().postDataJSON();
    operations.push(result ?? operation);
    if (operation === "REFRESH") {
      const jobs = ["later", "first"].map(id => ({ id, status: "PENDING", printRule: { autoPrint: true }, printer }));
      return route.fulfill({ json: { state: { ...state, jobs, printers: [{ ...printer, openCashDrawerOnCashPayment: true }],
        rules: [{ printerId: printer.id, autoPrint: true, isEnabled: true }] } } });
    }
    if (operation === "CLAIM" || operation === "CLAIM_NEXT") {
      return route.fulfill({ json: { entityId: jobId ?? "later", orderId: "paid", printPayload: { dataBase64: "G0BA" } } });
    }
    if (operation === "SUCCESS" && jobId === "first") {
      consent = drawerOrderId;
      await committed;
      return route.fulfill({ json: { entityId: jobId, drawerClaimId: "claim" } });
    }
    return route.fulfill({ json: { entityId: jobId } });
  });
  await page.evaluate(() => (window as unknown as { qaBeginCash(): void }).qaBeginCash());
  await page.clock.fastForward(5_100);
  await expect.poll(sends).toEqual(["ticket"]);
  await page.clock.runFor(100);
  expect(operations).toEqual(["REFRESH", "CLAIM"]);
  await page.evaluate(() => (window as unknown as { qaConfirmCash(): void }).qaConfirmCash());
  await expect.poll(() => consent).toBe("paid");
  expect(await sends()).toEqual(["ticket"]);
  commit();
  await expect.poll(() => operations).toEqual(["REFRESH", "CLAIM", "SUCCESS", "OPENED", "CLAIM_NEXT", "SUCCESS"]);
  expect(await sends()).toEqual(["ticket", "drawer", "ticket"]);
  expect(errors).toEqual([]);
});

for (const cashFirst of [true, false]) test("warm cash checkout prints before drawer, cashFirst=" + cashFirst, async ({ page }) => {
  const { commands, errors } = await setup(page, "READY", "/agent?drawer");
  await expect.poll(() => commands.some(c => c.operation === "HEARTBEAT")).toBe(true);
  const operations: string[] = [];
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const { operation, jobId, drawerOrderId } = route.request().postDataJSON();
    operations.push(operation);
    const index = operations.filter(op => op === "CLAIM_NEXT").length;
    await route.fulfill({ json: operation === "CLAIM_NEXT"
      ? { entityId: "job-" + index, orderId: index === 1 ? "paid" : "merged", hasMore: index === 1, printPayload: { dataBase64: "G0BA" } }
      : operation === "SUCCESS" && jobId === "job-1" && drawerOrderId === "paid"
        ? { entityId: jobId, drawerClaimId: "claim" } : { entityId: jobId } });
  });
  await page.evaluate(first => {
    const qa = window as unknown as { qaCheckout: (id: string, method: string) => void; qaPrintFirst: () => void };
    if (first) qa.qaCheckout("paid", "CASH");
    else qa.qaPrintFirst();
  }, cashFirst);
  const sends = () => page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends
    .map(raw => raw.includes("G0BA") ? "ticket" : raw.includes("peripheral") ? "drawer" : "probe"));
  await expect.poll(() => operations.includes("SUCCESS")).toBe(true);
  await expect.poll(async () => (await sends()).includes("drawer")).toBe(true);
  await expect.poll(sends).toEqual(["probe", "ticket", "drawer", "ticket"]);
  await expect.poll(() => operations).toEqual(["CLAIM_NEXT", "SUCCESS", "DRAWER_RESULT", "CLAIM_NEXT", "SUCCESS"]);
  expect(errors).toEqual([]);
});

for (const reason of ["visibilitychange", "offline", "switch"]) test("agent probes again after " + reason, async ({ page }) => {
  const { commands } = await setup(page, "READY", "/agent");
  await expect.poll(() => commands.some(c => c.operation === "HEARTBEAT")).toBe(true);
  await page.evaluate(reason => {
    (window as unknown as { qaMode: string }).qaMode = "OFFLINE";
    if (reason === "switch") localStorage.setItem("stallorder_printer_qa", "another");
    else if (reason === "offline") window.dispatchEvent(new Event(reason));
    else document.dispatchEvent(new Event(reason));
    window.dispatchEvent(new CustomEvent("stallorder:print-queue-changed", { detail: "qa" }));
  }, reason);
  await expect.poll(() => commands.some(c => c.operation === "WEBPRNT_DIAGNOSTIC")).toBe(true);
  expect(commands.some(c => c.operation === "CLAIM_NEXT" || c.operation === "CLAIM")).toBe(false);
});

test("a warm checkout bypasses an outstanding status refresh", async ({ page }) => {
  const { commands } = await setup(page, "READY", "/agent");
  await expect.poll(() => commands.some(command => command.operation === "HEARTBEAT")).toBe(true);
  let snapshotStarted = false;
  let releaseSnapshot!: () => void;
  const held = new Promise<void>(resolve => { releaseSnapshot = resolve; });
  const operations: string[] = [];
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const { operation } = route.request().postDataJSON();
    operations.push(operation);
    if (operation === "REFRESH") {
      snapshotStarted = true;
      await held;
      await route.abort().catch(() => {});
      return;
    }
    await route.fulfill({ json: operation === "CLAIM_NEXT"
      ? { entityId: "fixture-ticket", printPayload: { dataBase64: "G0BA" } } : {} });
  });
  try {
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await expect.poll(() => snapshotStarted).toBe(true);
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("stallorder:print-queue-changed", { detail: "qa" })));
    await expect.poll(() => operations.includes("SUCCESS")).toBe(true);
    expect(operations).toEqual(["REFRESH", "CLAIM_NEXT", "SUCCESS"]);
  } finally {
    releaseSnapshot();
  }
});

async function checkout(page: Page, id: string, payment = "OTHER") {
  await page.evaluate(({ id, payment }) => {
    (window as unknown as { qaCheckout: (id: string, payment: string) => void }).qaCheckout(id, payment);
  }, { id, payment });
}

async function getPilotCsv(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "匯出列印計時 CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Print_Timing_Pilot.csv");
  const path = await download.path();
  if (!path) throw new Error("QA_CSV_NOT_DOWNLOADED");
  const raw = readFileSync(path, "utf8");
  return { raw, rows: Papa.parse<Record<string, string>>(raw, { header: true, skipEmptyLines: true }).data };
}

for (const usePilot of [false, true]) test(`timing ${usePilot ? "enabled" : "off"} preserves one native send and one success per claimed job`, async ({ page }) => {
  const { commands, errors } = await setup(page, "READY", usePilot ? "/agent?pilot" : "/agent");
  await expect.poll(() => commands.some(command => command.operation === "HEARTBEAT")).toBe(true);
  const claims: string[] = [];
  const successes: string[] = [];
  const ticketOrder = ["synthetic-older-private-id", "synthetic-current-private-id"];
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const { operation, jobId } = route.request().postDataJSON();
    if (operation === "CLAIM_NEXT" && claims.length < 2) {
      const nonce = route.request().headers()["x-print-timing-nonce"] ?? "";
      const n = claims.push(nonce);
      const headers: Record<string, string> = nonce ? {
        "x-print-timing-job": [createHmac("sha256", nonce).update(ticketOrder[n - 1]).digest("hex"), n === 1 ? 2 : 1, 1, 0].join(","),
        "x-print-timing-version": "7654321",
        "server-timing": "print_total;dur=42.5, print_txn;dur=14, print_txn_body;dur=9",
      } : {};
      await route.fulfill({ headers, json: { entityId: "ticket-" + n, printPayload: { dataBase64: "G0BA" } } });
    } else {
      if (operation === "SUCCESS") successes.push(jobId);
      await route.fulfill({ json: operation === "CLAIM_NEXT" ? { entityId: null } : { state } });
    }
  });
  if (usePilot) {
    await expect(page.getByRole("button", { name: "匯出列印計時 CSV" })).toHaveCount(0);
    await page.getByRole("button", { name: "開始列印計時" }).click();
  } else {
    await expect(page.getByRole("button", { name: "開始列印計時" })).toHaveCount(0);
  }
  await checkout(page, "synthetic-checkout-that-does-not-own-oldest");
  await expect.poll(() => successes.length).toBe(1);
  await checkout(page, ticketOrder[1]);
  await expect.poll(() => successes.length).toBe(2);
  expect(successes).toEqual(["ticket-1", "ticket-2"]);
  expect(await page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends
    .filter(message => message.includes("G0BA")).length)).toBe(2);
  if (usePilot) {
    expect(claims.every(nonce => /^[0-9a-f-]{36}$/.test(nonce))).toBe(true);
    await expect(page.getByLabel("最近配對短碼")).not.toBeEmpty();
    await page.getByRole("button", { name: "停止列印計時" }).click();
    const { raw, rows } = await getPilotCsv(page);
    expect(raw).not.toContain(ticketOrder[1]);
    expect(raw).not.toContain(ticketOrder[0]);
    expect(raw).not.toContain(claims[0]);
    expect(raw).not.toContain("G0BA");
    expect(rows.find(row => row.claim_match === "older_or_other")).toMatchObject({
      checkout_ref: "", expected_copies: "2", api_revision: "7654321", server_txn_ms: "14.0",
    });
    expect(rows.find(row => row.claim_match === "matched")).toMatchObject({
      expected_copies: "1", page_revision: "1234567", api_revision: "7654321",
    });
    expect(rows.filter(row => row.stage === "send" && row.outcome === "ok")).toHaveLength(2);
    expect(rows.filter(row => row.stage === "ack_success" && row.outcome === "ok")).toHaveLength(2);
  } else {
    expect(claims).toEqual(["", ""]);
  }
  expect(errors).toEqual([]);
});

test("pageshow wake and native ticket timeout produce a failed ACK without an automatic replay", async ({ page }) => {
  const { commands, errors } = await setup(page, "SILENT_TICKET", "/agent?pilot");
  await expect.poll(() => commands.some(command => command.operation === "HEARTBEAT")).toBe(true);
  await page.getByRole("button", { name: "開始列印計時" }).click();
  const operations: string[] = [];
  const order = { id: "qa-wake-job", status: "PENDING", printRule: { autoPrint: true }, printer };
  await page.route("**/api/stalls/qa/print-jobs", async route => {
    const { operation } = route.request().postDataJSON();
    operations.push(operation);
    if (operation === "FAIL") expect(route.request().postDataJSON().error).toBe("PRINT_RESULT_UNKNOWN");
    if (operation === "CLAIM") {
      const nonce = route.request().headers()["x-print-timing-nonce"];
      expect(nonce).toBeTruthy();
      await route.fulfill({ headers: { "x-print-timing-job": "-,1,1,0" }, json: { entityId: order.id, printPayload: { dataBase64: "G0BA" } } });
    } else {
      await route.fulfill({ json: { state: { ...state, jobs: [order], rules: [{ printerId: printer.id, autoPrint: true, isEnabled: true }] } } });
    }
  });
  await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
  const sentTickets = () => page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends
    .filter(message => message.includes("G0BA")).length);
  await expect.poll(sentTickets).toBe(1);
  await page.clock.fastForward(30_100);
  await expect.poll(() => operations.filter(op => op === "FAIL").length).toBe(1);
  await page.clock.fastForward(6_000);
  expect(await sentTickets()).toBe(1);
  expect(operations.filter(op => ["CLAIM", "SUCCESS", "FAIL", "RETRY"].includes(op))).toEqual(["CLAIM", "FAIL"]);
  await page.getByRole("button", { name: "停止列印計時" }).click();
  const { rows } = await getPilotCsv(page);
  expect(rows.find(row => row.stage === "send")).toMatchObject({ wake: "pageshow", claim_path: "CLAIM", outcome: "timeout" });
  expect(rows.find(row => row.stage === "ack_fail")).toMatchObject({ outcome: "ok" });
  expect(errors).toEqual([]);
});

for (const mode of ["batch", "lost-ack", "hidden", "limit"] as const) {
  test("staff queue continues only after confirmed success: " + mode, async ({page}) => {
    const { commands, errors } = await setup(page, "READY", "/agent");
    await expect.poll(() => commands.some(c => c.operation === "HEARTBEAT")).toBe(true);
    const operations: string[] = [];
    let count = 0;
    await page.route("**/api/stalls/qa/print-jobs", async route => {
      const {operation, jobId} = route.request().postDataJSON();
      operations.push(operation);
      if (operation === "CLAIM_NEXT") {
        count++;
        await route.fulfill({json: { entityId: "job-" + count, hasMore: count < (mode === "limit" ? 10 : 3),
          printPayload: {dataBase64: "G0BA"} }});
        return;
      }
      if (operation === "SUCCESS") {
        expect(jobId).toBe("job-" + count);
        if (mode === "lost-ack") return route.abort();
        if (mode === "hidden") await page.evaluate(() => Object.defineProperty(document, "hidden", { value: true }));
      }
      await route.fulfill({json:{entityId:jobId}});
    });
    const start = performance.now();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent("stallorder:print-queue-changed", {detail:"qa"})));
    const expected = mode === "batch" ? 3 : mode === "limit" ? 5 : 1;
    await expect.poll(() => operations.filter(op => op === "SUCCESS").length, { timeout: 2000, intervals:[20] }).toBe(expected);
    console.log(mode, "last simulated ACK (ms)", Math.round(performance.now() - start));
    await page.clock.runFor(250);
    expect(operations).toEqual(Array.from({length:expected}, () => ["CLAIM_NEXT","SUCCESS"]).flat());
    expect(await page.evaluate(() => (window as unknown as {qaNativeSends:string[]}).qaNativeSends.filter(s=>s.includes("G0BA")).length)).toBe(expected);
    expect(errors).toEqual([]);
  });
}

for (const mode of ["old-first", "cold", "offline", "no-ticket", "reprint", "hidden", "switch", "print-error", "print-timeout", "drawer-error", "drawer-timeout", "lost-success", "wrong-job", "no-claim"]) {
  test("cash drawer safety: " + mode, async ({ page }) => {
    const { commands, errors } = await setup(page, "READY", "/agent?drawer");
    await expect.poll(() => commands.some(c => c.operation === "HEARTBEAT")).toBe(true);
    const seen: { operation: string; drawerOrderId?: string; result?: string; error?: string }[] = [];
    const sends = () => page.evaluate(() => (window as unknown as { qaNativeSends: string[] }).qaNativeSends
      .map(raw => raw.includes("G0BA") ? "ticket" : raw.includes("peripheral") ? "drawer" : "probe"));
    const pendingJob = { id: "current", status: "PENDING", printRule: { autoPrint: true }, printer };
    let claimed = 0;
    await page.route("**/api/stalls/qa/print-jobs", async route => {
      const body = route.request().postDataJSON();
      const { operation, jobId, drawerOrderId } = body;
      seen.push(body);
      if (operation === "REFRESH") {
        await route.fulfill({ json: { state: { ...state, printers: [{ ...printer, openCashDrawerOnCashPayment: true }],
          rules: [{ printerId: printer.id, autoPrint: true, isEnabled: true }], jobs: claimed ? [] : [pendingJob] } } });
        return;
      }
      if (operation === "CLAIM_NEXT" || operation === "CLAIM") {
        const old = mode === "old-first" && claimed === 0;
        claimed++;
        if (mode === "print-error") await page.evaluate(() => { Object.assign(window, { qaMode: "BUSY" }); });
        if (mode === "print-timeout") await page.evaluate(() => { Object.assign(window, { qaMode: "SILENT_TICKET" }); });
        await route.fulfill({ json: mode === "no-ticket" ? { entityId: null } : {
          entityId: old ? "old" : "current", orderId: old ? "unrelated" : mode === "reprint" ? undefined : "paid",
          hasMore: old, printPayload: { dataBase64: "G0BA" },
        } });
        return;
      }
      if (operation === "SUCCESS") {
        if (mode === "lost-success") return route.abort();
        if (mode === "wrong-job") return route.fulfill({ json: { entityId: "other", drawerClaimId: "claim" } });
        if (mode === "no-claim") return route.fulfill({ json: { entityId: jobId } });
        await page.evaluate(reason => {
          if (reason === "hidden") document.dispatchEvent(new Event("visibilitychange"));
          if (reason === "switch") window.dispatchEvent(new StorageEvent("storage", { key: "stallorder_printer_qa" }));
          if (reason === "drawer-error" || reason === "drawer-timeout") {
            Object.assign(window, { qaMode: reason === "drawer-error" ? "BUSY" : "SILENT" });
          }
        }, mode);
        await route.fulfill({ json: { entityId: jobId, drawerClaimId: drawerOrderId ? "claim" : undefined } });
        return;
      }
      await route.fulfill({ json: {} });
    });
    if (mode === "cold") await page.evaluate(() => window.dispatchEvent(new StorageEvent("storage", { key: "stallorder_printer_qa" })));
    if (mode === "offline") await page.evaluate(() => (window as unknown as { qaOffline: () => void }).qaOffline());
    else await checkout(page, "paid", "CASH");
    const printFailed = mode === "print-error" || mode === "print-timeout";
    if (mode === "print-timeout") {
      await expect.poll(sends).toContain("ticket");
      await page.clock.fastForward(30_100);
      await expect.poll(() => seen.find(c => c.operation === "FAIL")?.error).toBe("PRINT_RESULT_UNKNOWN");
    }
    if (mode === "drawer-timeout") {
      await expect.poll(sends).toContain("drawer");
      await page.clock.fastForward(10_100);
    }
    const outcome = { "old-first": "OPENED", cold: "OPENED", hidden: "NOT_SENT", switch: "NOT_SENT",
      "drawer-error": "FAILED", "drawer-timeout": "UNKNOWN" }[mode];
    if (outcome) await expect.poll(() => seen.find(c => c.operation === "DRAWER_RESULT")?.result).toBe(outcome);
    else await expect.poll(() => seen.map(c => c.operation)).toContain(
      mode === "no-ticket" ? "CLAIM_NEXT" : printFailed ? "FAIL" : "SUCCESS");
    if (mode === "old-first") expect(seen.filter(c => c.operation === "SUCCESS").map(c => c.drawerOrderId)).toEqual([undefined, "paid"]);
    if (["reprint", "offline"].includes(mode)) expect(seen.some(c => c.drawerOrderId)).toBe(false);
    if (["wrong-job", "no-claim"].includes(mode)) {
      expect(seen.find(c => c.operation === "SUCCESS")?.drawerOrderId).toBe("paid");
    }
    await page.clock.fastForward(5_100);
    const actual = await sends();
    expect(actual.filter(op => op !== "probe")).toEqual(mode === "no-ticket" ? [] : mode === "old-first"
      ? ["ticket", "ticket", "drawer"] : outcome && outcome !== "NOT_SENT" ? ["ticket", "drawer"] : ["ticket"]);
    if (mode === "cold") expect(actual.slice(1, 4)).toEqual(["probe", "ticket", "drawer"]);
    expect(seen.filter(c => c.operation === "FAIL")).toHaveLength(printFailed ? 1 : 0);
    if (printFailed) expect(seen.some(c => ["SUCCESS", "DRAWER_RESULT", "RETRY"].includes(c.operation))).toBe(false);
    expect(seen.filter(c => c.operation === "DRAWER_RESULT")).toHaveLength(outcome ? 1 : 0);
    expect(errors).toEqual([]);
  });
}
