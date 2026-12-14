import assert from "node:assert/strict";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { Browser } from "@playwright/test";
import { hash } from "bcryptjs";
import { assertIsolatedStorageQa } from "./qa-primary-only-storage";

export async function seedPreviewPrintTimingJobs(
  db: PrismaClient,
  { organizationId, stallId, printerId, ruleId, marker, orderIds }: {
    organizationId: string; stallId: string; printerId: string; ruleId: string;
    marker: string; orderIds: readonly [string, string, string];
  },
) {
  const jobIds = [randomUUID(), randomUUID(), randomUUID()] as const;
  const now = Date.now();
  await db.$transaction(async (tx) => {
    // WAITING_CONFIRMATION does not auto-queue a ticket; each case owns its one initial print job.
    await tx.order.createMany({ data: orderIds.map((id, index) => ({
      id, organizationId, stallId, orderNo: marker + "-" + index,
      trackingTokenHash: randomBytes(32).toString("hex"), idempotencyKey: randomUUID(), isTest: true,
      customerName: "Synthetic timing preview", subtotal: 0, total: 0, status: "WAITING_CONFIRMATION",
      deviceHash: randomBytes(32).toString("hex"), confirmationExpiresAt: new Date(now + 60_000),
    })) });
    await tx.printJob.createMany({ data: orderIds.map((orderId, index) => ({
      id: jobIds[index], organizationId, stallId, orderId, printerId, printRuleId: ruleId,
      queuedAt: new Date(now - (2 - index) * 30_000), copies: index === 1 ? 2 : 1,
      payload: { kind: "KITCHEN_58MM_STARPRNT", version: "kitchen-58mm-starprnt-v1",
        mediaType: "application/vnd.star.starprnt", content: "PREVIEW", dataBase64: "G0BA" },
    })) });
  });
  return jobIds;
}

export async function verifyPreviewWebPrntClaim(db: PrismaClient, browser: Browser, origin: string,
  headers: Record<string, string>, sourceSha: string, ref: string, orderId: string,
  suite: "claim-speed" | "timing-pilot" = "claim-speed") {
  assert.equal(process.env.GITHUB_REPOSITORY, "KenLeeYa/Stallorder-Platform");
  assert.equal(process.env.APP_PREVIEW, "true");
  assert.equal(process.env.VERCEL_ENV, "preview");
  assertIsolatedStorageQa({ ref, parentRef: process.env.SUPABASE_PARENT_PROJECT_REF!,
    databaseUrl: process.env.DATABASE_URL!, supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL! });
  assert.match(origin, /^https:\/\/stallorder-platform-[a-z0-9]+-ada76145-8663s-projects\.vercel\.app$/);
  const version = await fetch(origin + "/api/version", { headers, redirect: "error" });
  assert.ok(version.ok && (await version.json()).revision === sourceSha);
  const organizationId = "11111111-1111-4111-8111-111111111111";
  const marker = "preview-" + randomUUID().slice(0, 12);
  const email = marker + "@stallorder.invalid";
  const password = randomBytes(32).toString("base64url");
  const passwordHash = await hash(password, 10);
  const stallId = "22222222-2222-4222-8222-222222222222";
  const profileId = randomUUID(), printerId = randomUUID(), ruleId = randomUUID();
  const timingOrderIds = [randomUUID(), randomUUID(), randomUUID()] as const;
  const stall = await db.stall.findUniqueOrThrow({ where: { id: stallId, organizationId }, select: { slug: true } });
  assert.equal(await db.order.count({ where: { id: orderId, organizationId, stallId, isTest: true } }), 1);
  const settings = await db.stallOrderingSettings.findUniqueOrThrow({ where: { stallId }, select: { printModuleEnabled: true } });
  assert.equal(stall.slug, "aming-chicken");
  const context = await browser.newContext({ locale: "zh-TW", serviceWorkers: "block" });
  const times: Record<string, number[]> = { snapshot: [], direct: [] };
  let stage = "setup";
  try {
    await db.$transaction(async tx => {
      await tx.profile.create({ data: { id: profileId, displayName: marker, email, passwordHash,
        organizationMemberships: { create: { organizationId, role: "ORGANIZATION_OWNER" } } } });
      await tx.printer.create({ data: { id: printerId, organizationId, stallId, name: marker,
        connectionType: "WEBPRNT_BLUETOOTH", autoDetectEnabled: true } });
      await tx.printRule.create({ data: { id: ruleId, organizationId, stallId, printerId, name: marker, autoPrint: true } });
      if (!settings.printModuleEnabled) await tx.stallOrderingSettings.update({ where: { stallId }, data: { printModuleEnabled: true } });
    });
    await context.route(origin + "/**", route => route.continue({ headers: { ...route.request().headers(), ...headers } }));
    const page = await context.newPage();
    stage = "login";
    const destination = "/merchant/catalog?organizationId=" + organizationId;
    await page.goto(origin + "/login?next=" + encodeURIComponent(destination));
    await page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true }).click();
    await page.getByLabel("電子郵件").fill(email);
    await page.getByLabel("密碼", { exact: true }).fill(password);
    const [login] = await Promise.all([
      page.waitForResponse(response => response.url() === origin + "/api/auth/login"
        && response.request().method() === "POST", { timeout: 45_000 }),
      page.getByRole("button", { name: "登入", exact: true }).click(),
    ]);
    assert.equal(login.status(), 200);
    stage = "authenticated-redirect";
    await page.waitForURL(url => url.origin === origin && url.pathname === "/merchant/catalog", { timeout: 45_000 });
    const endpoint = "/api/stalls/" + encodeURIComponent(stall.slug) + "/print-jobs";
    const command = (body: Record<string, string>, responseMode: string, nonce?: string) => page.evaluate(async input => {
      const csrf = document.cookie.split("; ").find(value => value.startsWith("stallorder_csrf="))?.split("=")[1];
      if (!csrf) throw new Error("PREVIEW_WEBPRNT_CSRF_MISSING");
      const response = await fetch(input.endpoint, { method: "POST", redirect: "error",
        headers: { "Content-Type": "application/json", "x-csrf-token": decodeURIComponent(csrf),
          "x-print-response": input.responseMode, ...(input.nonce ? { "x-print-timing-nonce": input.nonce } : {}) },
        body: JSON.stringify(input.body) });
      if (!response.ok) throw new Error("PREVIEW_WEBPRNT_" + input.body.operation + "_" + response.status);
      return { result: await response.json(), serverTiming: response.headers.get("server-timing"),
        job: response.headers.get("x-print-timing-job"), version: response.headers.get("x-print-timing-version") };
    }, { endpoint, body, responseMode, nonce });
    if (suite === "timing-pilot") {
      stage = "timing-pilot-fixture";
      const [, oldOrderId, currentOrderId] = timingOrderIds;
      const [off, older, newer] = await seedPreviewPrintTimingJobs(db, {
        organizationId, stallId, printerId, ruleId, marker, orderIds: timingOrderIds,
      });
      const nonce = randomUUID();
      const tag = (id: string) => createHmac("sha256", nonce).update(id).digest("hex");
      const claim = { operation: "CLAIM_NEXT", printerId };
      stage = "timing-pilot-no-client-opt-in";
      const disabled = await command(claim, "ticket");
      assert.equal(disabled.result.entityId, off);
      assert.equal(disabled.result.printPayload.dataBase64, "G0BA");
      assert.equal(disabled.job, null);
      assert.equal(disabled.version, null);
      assert.doesNotMatch(disabled.serverTiming ?? "", /print_(?:txn|total);/);
      const ackOff = await command({ operation: "SUCCESS", jobId: off }, "ack");
      assert.equal(ackOff.job, null);
      stage = "timing-pilot-older-multi-copy";
      const enabled = await command(claim, "ticket", nonce);
      assert.equal(enabled.result.entityId, older);
      assert.deepEqual(enabled.result.printPayload, disabled.result.printPayload);
      assert.equal(enabled.job, [tag(oldOrderId), 2, 1, 0].join(","));
      assert.notEqual(enabled.job?.split(",")[0], tag(currentOrderId));
      assert.equal(enabled.version, sourceSha);
      for (const metric of ["total", "auth", "feature", "txn", "txn_body", "audit"]) {
        assert.match(enabled.serverTiming ?? "", new RegExp(`(?:^|, )print_${metric};dur=\\d+(?:\\.\\d+)?(?:,|$)`));
      }
      await command({ operation: "SUCCESS", jobId: older }, "ack");
      stage = "timing-pilot-current-failure";
      const current = await command(claim, "ticket", nonce);
      assert.equal(current.result.entityId, newer);
      assert.equal(current.job, [tag(currentOrderId), 1, 1, 0].join(","));
      await command({ operation: "FAIL", jobId: newer, error: "Synthetic bridge timeout" }, "ack");
      const rows = await db.printJob.findMany({ where: { id: { in: [off, older, newer] }, organizationId, stallId, printerId },
        select: { id: true, status: true, attemptCount: true, copies: true } });
      const byId = new Map(rows.map(({ id, ...result }) => [id, result]));
      assert.deepEqual(byId.get(off), { status: "SUCCEEDED", attemptCount: 1, copies: 1 });
      assert.deepEqual(byId.get(older), { status: "SUCCEEDED", attemptCount: 1, copies: 2 });
      assert.deepEqual(byId.get(newer), { status: "FAILED", attemptCount: 1, copies: 1 });
      const empty = await command(claim, "ticket", nonce);
      assert.equal(empty.result.entityId, null);
      assert.equal(empty.job, null);
      const report = { sourceSha, runtimeTarget: "preview", synthetic: true, claimWithoutOptInHasNoDiagnostics: true,
        unchangedTicketBody: true, oldOrderOpaqueTagNotCurrent: true, olderExpectedCopies: 2, timingHeaders: true,
        successfulAcks: 2, failureAck: 1, attemptedOnceEach: true, noReclaimAfterFailure: true, physicalPaperMeasured: false };
      console.log("PREVIEW_PRINT_TIMING_PASSED", JSON.stringify(report));
      return report;
    }
    // Alternate the two supported request paths against the same isolated database and login.
    for (const mode of ["snapshot", "direct", "direct", "snapshot", "snapshot", "direct"]) {
      stage = mode + "-fixture";
      const jobId = randomUUID();
      const payload = { kind: "KITCHEN_58MM_STARPRNT", version: "kitchen-58mm-starprnt-v1",
        mediaType: "application/vnd.star.starprnt", content: "PREVIEW", dataBase64: "G0BA" };
      await db.printJob.create({ data: { id: jobId, organizationId, stallId, orderId, printerId, printRuleId: ruleId, payload } });
      stage = mode + "-request";
      const start = performance.now();
      if (mode === "snapshot") {
        const { result: snapshot } = await command({ operation: "REFRESH" }, "");
        assert.ok(snapshot.state.jobs.some((job: { id: string }) => job.id === jobId), "PREVIEW_WEBPRNT_TICKET_NOT_LISTED");
      }
      const { result: ticket } = await command(mode === "direct" ? { operation: "CLAIM_NEXT", printerId } : { operation: "CLAIM", printerId, jobId }, "ticket");
      const elapsed = Math.round(performance.now() - start);
      assert.ok(ticket.entityId === jobId && ticket.printPayload?.dataBase64 === "G0BA", "PREVIEW_WEBPRNT_TICKET_MISMATCH");
      await command({ operation: "SUCCESS", jobId }, "ack");
      const job = await db.printJob.findUniqueOrThrow({ where: { id: jobId }, select: { status: true, attemptCount: true, copies: true } });
      assert.deepEqual(job, { status: "SUCCEEDED", attemptCount: 1, copies: 1 });
      times[mode].push(elapsed);
      await db.printJob.delete({ where: { id: jobId } });
    }
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[1];
    const report = { snapshotMs: times.snapshot, directMs: times.direct,
      snapshotMedianMs: median(times.snapshot), directMedianMs: median(times.direct), nativePaperMeasured: false };
    console.log("PREVIEW_WEBPRNT_TIMING", JSON.stringify(report));
    assert.ok(report.directMedianMs < report.snapshotMedianMs, "PREVIEW_WEBPRNT_NO_MEASURED_GAIN");
    return report;
  } catch (error) {
    const reason = error instanceof Error ? error.message.match(/PREVIEW_WEBPRNT_[A-Z0-9_]+/)?.[0] : undefined;
    const dbCode = error && typeof error === "object" && "code" in error && /^P[0-9]{4}$/.test(String(error.code)) ? String(error.code) : undefined;
    console.error("PREVIEW_WEBPRNT_CHECK_FAILED", { stage, reason, dbCode });
    throw error;
  } finally {
    try { await context.close(); } finally {
      await db.$transaction(async tx => {
        await tx.printJob.deleteMany({ where: { printerId, printRuleId: ruleId,
          orderId: { in: suite === "timing-pilot" ? [...timingOrderIds] : [orderId] }, stallId, organizationId } });
        if (suite === "timing-pilot") {
          await tx.order.deleteMany({ where: { id: { in: [...timingOrderIds] }, organizationId, stallId, isTest: true } });
        }
        await tx.printRule.deleteMany({ where: { id: ruleId, printerId, stallId, organizationId } });
        await tx.printer.deleteMany({ where: { id: printerId, stallId, organizationId } });
        if (!settings.printModuleEnabled) await tx.stallOrderingSettings.update({ where: { stallId }, data: { printModuleEnabled: false } });
      });
    }
  }
}
