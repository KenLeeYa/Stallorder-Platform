import { createHash } from "node:crypto";
import { Prisma, type PrintJob } from "@prisma/client";

type Scope = { organizationId: string; stallId: string; actorProfileId: string; requestId: string };
type Tx = Prisma.TransactionClient;

// Append-only milestones. The audit PK arbitrates races, never a read-then-send.
// A committed claim is UNKNOWN until reported. It cannot guarantee physical exactly-once.
function milestone(key: string) {
  const hex = createHash("sha256").update("cash-drawer:" + key).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), "4" + hex.slice(13, 16), "8" + hex.slice(17, 20), hex.slice(20, 32)].join("-");
}

function intentId(scope: Scope, paymentId: string, groupId: string | null) {
  return milestone([scope.organizationId, scope.stallId, groupId ? "group" : "payment", groupId ?? paymentId].join(":"));
}

// Run after all payment and routing writes, before checkout commits. xmin alone
// also matches updated old roots, so require the routing INSERT's transaction time.
export async function recordCashCheckout(tx: Tx, scope: Scope, orderIds: string[]) {
  const [row] = await tx.$queryRaw<{
    paymentId: string; groupId: string | null; jobId: string | null; printerId: string | null; offline: boolean;
  }[]>`
    SELECT p.id AS "paymentId", p.checkout_group_id AS "groupId", j.id AS "jobId",
      j.printer_id AS "printerId",
      bool_or(o.source = 'OFFLINE_POS' OR p.offline_payment_method IS NOT NULL) OVER () AS offline
    FROM public.payments p
    JOIN public.orders o ON o.id = p.order_id AND o.stall_id = p.stall_id AND o.organization_id = p.organization_id
    LEFT JOIN public.print_jobs j ON j.order_id = p.order_id AND j.stall_id = p.stall_id
      AND j.organization_id = p.organization_id AND j.xmin = pg_current_xact_id()::xid
      AND j.created_at = transaction_timestamp() AND j.status = 'PENDING'
      AND j.amendment_id IS NULL AND j.offline_print_job_id IS NULL
      AND (j.reprint_of_id IS NULL OR j.is_routing_copy)
      AND EXISTS (
        SELECT 1 FROM public.print_rules r JOIN public.printers d ON d.id = r.printer_id
        WHERE r.id = j.print_rule_id AND r.is_enabled AND r.auto_print AND r.deleted_at IS NULL
          AND r.stall_id = p.stall_id AND r.organization_id = p.organization_id
          AND d.id = j.printer_id AND d.stall_id = p.stall_id AND d.organization_id = p.organization_id
          AND d.is_enabled AND d.auto_detect_enabled AND d.open_cash_drawer_on_cash_payment
          AND d.connection_type = 'WEBPRNT_BLUETOOTH'
      )
    WHERE p.organization_id = ${scope.organizationId}::uuid AND p.stall_id = ${scope.stallId}::uuid
      AND p.order_id IN (${Prisma.join(orderIds.map(id => Prisma.sql`${id}::uuid`))})
      AND p.xmin = pg_current_xact_id()::xid AND p.method = 'CASH' AND p.status = 'PAID'
    ORDER BY j.queued_at ASC NULLS LAST, j.id ASC, p.id ASC LIMIT 1
  `;
  if (!row) throw new Error("CASH_CHECKOUT_NOT_FOUND");
  const { paymentId, groupId, jobId, printerId, offline } = row;
  await tx.auditLog.createMany({
    skipDuplicates: true,
    data: {
      ...scope, id: intentId(scope, paymentId, groupId), entityType: "CASH_CHECKOUT",
      entityId: groupId ?? paymentId, outcome: "SUCCESS", action: "CASH_DRAWER_PENDING_MANUAL",
      afterJson: { paymentId, groupId, jobId: offline ? null : jobId, printerId,
        reason: offline ? "OFFLINE" : jobId ? "NOT_SENT" : "NO_AUTO_TICKET" },
    },
  });
  return offline ? null : jobId;
}

export async function claimCashDrawer(tx: Tx, scope: Scope, job: PrintJob, orderId: string) {
  if (job.orderId !== orderId || job.attemptCount !== 1 || !job.printerId || job.amendmentId
    || job.offlinePrintJobId || (job.reprintOfId && !job.isRoutingCopy)) return;
  const { organizationId, stallId, actorProfileId } = scope;
  const payment = await tx.payment.findFirst({
    where: {
      organizationId, stallId, orderId, recordedById: actorProfileId, method: "CASH", status: "PAID", offlinePaymentMethod: null,
      stall: { printers: { some: {
        id: job.printerId, organizationId, stallId, isEnabled: true, autoDetectEnabled: true,
        openCashDrawerOnCashPayment: true, connectionType: "WEBPRNT_BLUETOOTH",
      } } },
    },
    select: { id: true, checkoutGroupId: true },
  });
  if (!payment) return;
  const id = intentId(scope, payment.id, payment.checkoutGroupId);
  const intent = await tx.auditLog.findFirst({
    where: { id, organizationId, stallId, actorProfileId, action: "CASH_DRAWER_PENDING_MANUAL",
      createdAt: { gte: new Date(Date.now() - 60_000) } },
    select: { afterJson: true, entityId: true },
  });
  const binding = intent?.afterJson as Prisma.JsonObject | undefined;
  if (!intent || binding?.jobId !== job.id || binding.printerId !== job.printerId || binding.paymentId !== payment.id) return;
  const claimId = milestone("claim:" + id);
  const claim = await tx.auditLog.createMany({
    skipDuplicates: true,
    data: { ...scope, id: claimId, entityType: "CASH_CHECKOUT", entityId: intent.entityId,
      action: "CASH_DRAWER_UNKNOWN", outcome: "SUCCESS", afterJson: { intentId: id, jobId: job.id, printerId: job.printerId } },
  });
  return claim.count === 1 ? claimId : undefined;
}

export async function recordDrawerResult(tx: Tx, scope: Scope, claimId: string, result: "OPENED" | "UNKNOWN" | "NOT_SENT" | "FAILED") {
  const { organizationId, stallId, actorProfileId } = scope;
  const claim = await tx.auditLog.findFirst({
    where: { id: claimId, organizationId, stallId, actorProfileId, action: "CASH_DRAWER_UNKNOWN" },
    select: { entityId: true },
  });
  if (!claim) return false;
  const written = await tx.auditLog.createMany({
    skipDuplicates: true,
    data: { ...scope, id: milestone("result:" + claimId), entityType: "CASH_CHECKOUT", entityId: claim.entityId,
      action: "CASH_DRAWER_RESULT", outcome: result === "OPENED" ? "SUCCESS" : "FAILURE", afterJson: { claimId, result } },
  });
  return written.count === 1;
}
