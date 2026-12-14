import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { seedPreviewPrintTimingJobs } from "./qa-preview-webprnt-claim";

async function main() {
  // This test is only for the disposable local Supabase project on port 57922.
  // Never fall back to DATABASE_URL or a shared fixture database.
  const databaseUrl = process.env.QA_PRINT_TIMING_LOCAL_DB_URL;
  assert.equal(databaseUrl === "postgresql://postgres:postgres@127.0.0.1:57922/postgres", true,
    "QA requires the dedicated loopback Supabase database");
  const db = new PrismaClient({ datasourceUrl: databaseUrl });
  const organizationId = "11111111-1111-4111-8111-111111111111";
  const stallId = "22222222-2222-4222-8222-222222222222";
  const printerId = randomUUID(), ruleId = randomUUID();
  const orderIds = [randomUUID(), randomUUID(), randomUUID()] as const;
  const marker = "local-print-timing-" + randomUUID().slice(0, 12);
  const orders = { organizationId, stallId, isTest: true, id: { in: [...orderIds] } };
  const printJobs = { organizationId, stallId, printerId, printRuleId: ruleId, orderId: { in: [...orderIds] } };
  try {
    const stall = await db.stall.findUniqueOrThrow({ where: { id: stallId, organizationId }, select: { slug: true } });
    assert.equal(stall.slug, "aming-chicken");
    const settings = await db.stallOrderingSettings.findUniqueOrThrow({ where: { stallId } });
    assert.equal(settings.printModuleEnabled, true, "The print triggers must be enabled for this regression");
    try {
      await db.$transaction(async (tx) => {
        await tx.printer.create({ data: { id: printerId, organizationId, stallId, name: marker,
          connectionType: "WEBPRNT_BLUETOOTH", autoDetectEnabled: true } });
        await tx.printRule.create({ data: { id: ruleId, organizationId, stallId, printerId, name: marker, autoPrint: true } });
      });
      const ids = await seedPreviewPrintTimingJobs(db, { organizationId, stallId, printerId, ruleId, marker, orderIds });
      assert.equal(await db.order.count({ where: orders }), 3);
      const jobs = await db.printJob.findMany({
        where: { organizationId, stallId, orderId: { in: [...orderIds] } },
        orderBy: [{ queuedAt: "asc" }, { id: "asc" }],
        select: { id: true, orderId: true, printerId: true, printRuleId: true,
          copies: true, status: true, attemptCount: true, payload: true },
      });
      assert.deepEqual(jobs.map((job) => job.id), [...ids]);
      assert.deepEqual(jobs.map((job) => job.orderId), [...orderIds]);
      assert.deepEqual(jobs.map((job) => job.copies), [1, 2, 1]);
      assert.ok(jobs.every((job) => job.status === "PENDING" && job.attemptCount === 0
        && job.printerId === printerId && job.printRuleId === ruleId));
      assert.ok(jobs[0].payload);
      assert.deepEqual(jobs.map((job) => job.payload), [jobs[0].payload, jobs[0].payload, jobs[0].payload]);
      await assert.rejects(db.printJob.create({ data: { organizationId, stallId, printerId, printRuleId: ruleId,
        orderId: orderIds[0] } }), (error) => error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002");
      assert.equal(await db.printJob.count({ where: printJobs }), 3);
    } finally {
      await db.$transaction(async (tx) => {
        await tx.printJob.deleteMany({ where: printJobs });
        await tx.order.deleteMany({ where: orders });
        await tx.printRule.deleteMany({ where: { id: ruleId, organizationId, stallId, printerId } });
        await tx.printer.deleteMany({ where: { id: printerId, organizationId, stallId } });
      });
    }
    assert.equal(await db.order.count({ where: orders }), 0);
    assert.equal(await db.printJob.count({ where: printJobs }), 0);
    assert.equal(await db.printRule.count({ where: { id: ruleId, organizationId, stallId } }), 0);
    assert.equal(await db.printer.count({ where: { id: printerId, organizationId, stallId } }), 0);
    console.log("LOCAL_PRINT_TIMING_FIXTURE_PASSED", JSON.stringify({ distinctSyntheticOrders: 3,
      initialPrintJobs: 3, oldestFirstCopies: [1, 2, 1], unchangedTicketPayload: true,
      duplicateInitialJobRejected: "P2002", ownedFixtureResidue: 0 }));
  } finally { await db.$disconnect(); }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Local fixture verification failed");
  process.exitCode = 1;
});
