import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { chromium, expect } from "@playwright/test";
import { assertIsolatedStorageQa } from "./qa-primary-only-storage";
import { preparePreviewFixture, restorePreviewFixture, type PreviewFixtureState } from "./qa-preview-fixture-state";
import { readPreviewPrincipalDiagnostic, verifyPreviewDatabasePrincipal } from "./qa-preview-database-principal";
import { verifyQrMenuSearch } from "./qa-qr-menu-search";
import { finishPreviewQa, previewQaFailure } from "./qa-preview-cleanup";

const ORGANIZATION = "11111111-1111-4111-8111-111111111111";
const STALL = "22222222-2222-4222-8222-222222222222";
let phase = "preflight";
const required = (name: string) => {
  assert.ok(process.env[name]?.trim(), "PREVIEW_ORDER_QA_CONFIGURATION_MISSING");
  return process.env[name]!.trim();
};

export function assertPreviewOrderSession(status: number, body: unknown) {
  assert.ok(status === 200 || status === 201, "PREVIEW_QR_SESSION_FAILED");
  assert.ok(body && typeof body === "object" && !Array.isArray(body), "PREVIEW_QR_SESSION_BODY_INVALID");
  const session = body as Record<string, unknown>;
  assert.ok(typeof session.orderSessionToken === "string" && /^stos_[A-Za-z0-9_-]{43}$/.test(session.orderSessionToken),
    "PREVIEW_QR_SESSION_TOKEN_INVALID");
  assert.ok(typeof session.expiresAt === "string" && Date.parse(session.expiresAt) > Date.now(), "PREVIEW_QR_SESSION_EXPIRY_INVALID");
  assert.equal(session.orderingMode, "DEFAULT", "PREVIEW_QR_SESSION_MODE_INVALID");
}

async function main() {
  assert.ok(process.env.GITHUB_ACTIONS === "true" && process.env.VERCEL_ENV === "preview"
    && process.env.GITHUB_REPOSITORY === "KenLeeYa/Stallorder-Platform", "PREVIEW_ORDER_QA_INVOCATION_INVALID");
  const ref = required("PREVIEW_ORDER_BRANCH_REF");
  assertIsolatedStorageQa({ ref, parentRef: required("SUPABASE_PARENT_PROJECT_REF"),
    supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL"), databaseUrl: required("DATABASE_URL") });
  const base = new URL(required("PREVIEW_ORDER_BASE_URL"));
  assert.ok(base.protocol === "https:" && !base.username && !base.password && !base.port
    && /^stallorder-platform-[a-z0-9]+-ada76145-8663s-projects\.vercel\.app$/.test(base.hostname), "PREVIEW_ORDER_QA_HOST_INVALID");
  const sourceSha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  const headers = { "x-vercel-protection-bypass": required("VERCEL_AUTOMATION_BYPASS_SECRET") };
  const version = await fetch(`${base.origin}/api/version`, { headers, redirect: "error", signal: AbortSignal.timeout(20_000) });
  assert.ok(version.ok && (await version.json()).revision === sourceSha, "PREVIEW_ORDER_QA_REVISION_MISMATCH");
  const prisma = new PrismaClient();
  const browser = await chromium.launch();
  let orderId = "";
  let fixtureState: PreviewFixtureState | undefined;
  let failure: Error | undefined;
  try {
    phase = "actual-next-database-principal";
    const principal = await verifyPreviewDatabasePrincipal(prisma, { origin: base.origin, headers,
      sourceSha, ref, parentRef: required("SUPABASE_PARENT_PROJECT_REF"),
      supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL"), databaseUrl: required("DATABASE_URL") });
    await mkdir("artifacts", { recursive: true });
    await writeFile("artifacts/preview-database-principal.json", JSON.stringify(principal, null, 2));
    console.log("PASS: hosted database authorization, anonymous/non-admin/revoked denials and owned fixture cleanup.");
    if (process.env.QA_WEB_MERCHANT_APPLICATIONS === "true") {
      phase = "merchant-application-web";
      const { verifyPreviewMerchantApplications } = await import("./qa-preview-merchant-applications");
      const report = await verifyPreviewMerchantApplications(prisma, browser, base.origin, headers, sourceSha, ref);
      console.log(JSON.stringify({ event: "preview-merchant-application-qa", ...report }));
    }
    if (process.env.QA_WEB_CATALOG === "true") {
      phase = "merchant-catalog-web";
      const { verifyPreviewCatalog } = await import("./qa-preview-catalog");
      const result = await verifyPreviewCatalog(prisma, browser, base.origin, headers, sourceSha, ref);
      console.log(JSON.stringify({ event: "preview-web-catalog", ...result }));
    }
    phase = "synthetic-fixture";
    // These are the reviewed synthetic fixtures, never a parent or the retired DR.
    fixtureState = await preparePreviewFixture(prisma, prepared => { fixtureState = prepared; });
    const context = await browser.newContext({ locale: "zh-TW", timezoneId: "Asia/Taipei", serviceWorkers: "block" });
    await context.route(`${base.origin}/**`, (route) => route.continue({ headers: { ...route.request().headers(), ...headers } }));
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const errors: string[] = [];
    page.on("pageerror", () => errors.push("pageerror"));
    phase = "qr-session";
    // Read the actual browser response as soon as it arrives, independent of page load.
    const session = page.waitForResponse(response => response.url() === base.origin + "/api/public-order/create-order-session"
      && response.request().method() === "POST").then(async response => {
      phase = "qr-session-response";
      console.log("Hosted QR session response status:", response.status());
      let body: unknown;
      try { body = await response.json(); } catch {
        throw new Error(response.request().failure()?.errorText === "net::ERR_ABORTED"
          ? "PREVIEW_QR_SESSION_ABORTED" : "PREVIEW_QR_SESSION_BODY_UNREADABLE");
      }
      assertPreviewOrderSession(response.status(), body);
    });
    await Promise.all([session, page.goto(`${base.origin}/q/demo-aming-chicken-table-a1-qr-2026`, { waitUntil: "domcontentloaded" })]);
    phase = "qr-menu-ready";
    const add = page.getByRole("button", { name: "增加 冬瓜茶", exact: true });
    await expect(add).toBeEnabled();
    phase = "qr-menu-search";
    await verifyQrMenuSearch(page);
    console.log("PASS: hosted product search, empty results and menu restoration.");
    await mkdir("artifacts", { recursive: true });
    phase = "responsive-menu";
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(add).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.screenshot({ path: `artifacts/preview-public-order-${width}.png` });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    phase = "mobile-checkout";
    await add.click();
    await page.getByTestId("qr-mobile-cart-summary").click();
    await page.getByTestId("qr-cart-panel").getByRole("button", { name: "繼續填寫訂購資料", exact: true }).click();
    const upsell = page.getByRole("dialog", { name: "結帳前，再看看", exact: true });
    if (await upsell.isVisible()) await upsell.getByRole("button", { name: "不用，直接結帳", exact: true }).click();
    await page.getByLabel("訂單備註", { exact: true }).fill(`Preview browser QA ${process.env.GITHUB_RUN_ID}`);
    const acknowledgment = page.getByRole("checkbox", { name: /我已了解目前預估等候時間/ });
    if (await acknowledgment.isVisible()) await acknowledgment.check();
    const submitted = page.waitForResponse((response) => response.url().endsWith("/create-public-order") && response.request().method() === "POST");
    phase = "order-submission";
    await page.getByRole("button", { name: "送出訂單", exact: true }).click();
    const result = await submitted;
    assert.ok([200, 201].includes(result.status()), "PREVIEW_QR_SUBMISSION_FAILED");
    orderId = result.request().postDataJSON().clientOrderId;
    assert.match(orderId, /^[a-f0-9-]{36}$/);
    const marked = await prisma.order.updateMany({ where: { id: orderId, organizationId: ORGANIZATION, stallId: STALL }, data: { isTest: true } });
    assert.equal(marked.count, 1, "PREVIEW_QR_ORDER_SCOPE_INVALID");
    phase = "order-tracker";
    await expect(page).toHaveURL(/\/order\/sto_/);
    await expect(page.getByTestId("public-order-tracker-header")).toBeVisible();
    assert.equal(errors.length, 0, "PREVIEW_QR_BROWSER_ERROR");
    if (process.env.QA_PRINT_TIMING_PILOT === "true") {
      phase = "hosted-print-timing-pilot";
      const { verifyPreviewWebPrntClaim } = await import("./qa-preview-webprnt-claim");
      const report = await verifyPreviewWebPrntClaim(prisma, browser, base.origin, headers, sourceSha, ref, orderId, "timing-pilot");
      await writeFile("artifacts/preview-print-timing.json", JSON.stringify(report, null, 2));
    }
    if (process.env.QA_WEBPRNT_CLAIM_NEXT === "true") {
      phase = "webprnt-claim-latency";
      const { verifyPreviewWebPrntClaim } = await import("./qa-preview-webprnt-claim");
      await verifyPreviewWebPrntClaim(prisma, browser, base.origin, headers, sourceSha, ref, orderId);
    }
    await writeFile("artifacts/preview-public-order.json", JSON.stringify({ sourceSha, backend: ref,
      origin: base.origin, widths: [320, 390, 768, 1440], realBrowserSession: true, realBrowserOrderTracker: true,
      physicalPrinting: "disabled", turnstile: "official-test-key", serviceWorkers: "blocked-for-protection-header-test" }, null, 2));
    console.log("PASS: hosted QR session, 4 responsive widths, mobile checkout and actual order tracker.");
  } catch (error) { failure = previewQaFailure(error); }
  await finishPreviewQa(failure, {
    order: async () => {
      if (orderId) await prisma.order.deleteMany({ where: { id: orderId, organizationId: ORGANIZATION, stallId: STALL, isTest: true } });
    },
    browser: () => browser.close(),
    fixture: async () => {
      if (fixtureState) {
        await restorePreviewFixture(prisma, fixtureState);
        console.log("PASS: borrowed hours and printer fixture restored with exact readback.");
      }
    },
    database: () => prisma.$disconnect(),
  });
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) void main().catch((error: unknown) => {
  const principal = readPreviewPrincipalDiagnostic(error);
  const candidateCleanup = error && typeof error === "object" && "previewCleanupFailures" in error
    ? error.previewCleanupFailures : undefined;
  const cleanup = Array.isArray(candidateCleanup)
    ? ["order", "browser", "fixture", "database"].filter(step => candidateCleanup.includes(step)) : undefined;
  const sessionFailure = error instanceof Error && [
    "PREVIEW_QR_SESSION_FAILED", "PREVIEW_QR_SESSION_BODY_INVALID", "PREVIEW_QR_SESSION_TOKEN_INVALID",
    "PREVIEW_QR_SESSION_EXPIRY_INVALID", "PREVIEW_QR_SESSION_MODE_INVALID", "PREVIEW_QR_SESSION_ABORTED", "PREVIEW_QR_SESSION_BODY_UNREADABLE",
  ].includes(error.message) ? error.message : undefined;
  console.error("PREVIEW_PUBLIC_ORDER_BROWSER_QA_FAILED", { phase, sessionFailure, principal, cleanup });
  process.exitCode = 1;
});
