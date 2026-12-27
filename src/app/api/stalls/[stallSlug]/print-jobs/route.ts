import { claimCashDrawer, recordDrawerResult } from "@/server/printing/cash-drawer";
import { Prisma } from "@prisma/client";
import { after, NextResponse } from "next/server";
import { recordAuditEvent } from "@/lib/audit";
import { authorizeApiRequest } from "@/lib/authorization";
import { validateCsrf } from "@/lib/csrf";
import { readJson } from "@/lib/http";
import {
  ManagerAuthorizationError,
  verifyManagerAuthorization,
} from "@/lib/manager-authorization";
import {
  createPrinterTestPayload,
  printTicketPayloadSchema,
  type PrintTicketPayload,
  type PrintPaperWidth,
} from "@/lib/kitchen-print-ticket";
import { MAX_PRINT_RULES_PER_STALL } from "@/lib/print-center-types";
import {
  getAutoPrintState,
  getPrintQueueState,
  printQueueCommandSchema,
  reconcileStalePrintJobs,
} from "@/lib/print-queue";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/rbac";
import { claimPilot, pilotScopeUntil } from "@/server/printing/print-timing-pilot";
import { checkRateLimit } from "@/lib/rate-limit";
import { hashClientIp } from "@/lib/security";
import { entitlementErrorResponse } from "@/server/billing/entitlement-http";
import { entitlementService } from "@/server/billing/entitlement-service";
import {
  cloudPrntServerUrl,
  createCloudPrntCredential,
  rotateCloudPrntCredential,
  type CloudPrntCredential,
} from "@/server/cloudprnt/cloudprnt-credentials";
import {
  printJobTicketSelect,
  resolvePrintJobTicketPayload,
} from "@/server/printing/print-job-ticket";
import { completeStreamlinedOrderAfterPrint } from "@/server/printing/streamlined-order-completion";

type RouteContext = { params: Promise<{ stallSlug: string }> };
type Transaction = Prisma.TransactionClient;
type PrintQueueCommand = ReturnType<typeof printQueueCommandSchema.parse>;
type CloudPrntSetup = {
  serverUrl: string;
  deviceId: string;
  deviceToken: string;
  pollingIntervalSeconds: 5;
  responseTimeoutSeconds: 60;
};

class PrintQueueNotFoundError extends Error {}
class PrintQueueConflictError extends Error {
  constructor(readonly code = "PRINT_QUEUE_CONFLICT") {
    super(code);
  }
}

const capabilityGatedOperations = new Set<PrintQueueCommand["operation"]>([
  "REGISTER_PRINTER",
  "UPDATE_PRINTER",
  "ROTATE_CLOUDPRNT_TOKEN",
  "TEST_PRINTER",
  "AUTHORIZE_CASH_DRAWER",
  "CREATE_RULE",
  "UPDATE_RULE",
  "DELETE_RULE",
  "QUEUE",
  "QUEUE_RECEIPT",
  "CLAIM",
  "CLAIM_NEXT",
  "REPRINT",
]);

const serializableOperations = new Set<PrintQueueCommand["operation"]>([
  "UPDATE_PRINTER",
  "ROTATE_CLOUDPRNT_TOKEN",
  "CREATE_RULE",
  "UPDATE_RULE",
  "DELETE_RULE",
  "CLAIM",
  "CLAIM_NEXT",
]);

export async function GET(request: Request, context: RouteContext) {
  const { stallSlug } = await context.params;
  const authorization = await authorizeApiRequest(request, stallSlug, "MANAGE_PRINT_QUEUE");
  if (!authorization.ok) return authorization.response;
  return NextResponse.json(
    { state: await getPrintQueueState(authorization.stall.id, authorization.stall.organizationId) },
    { headers: { "cache-control": "no-store", "x-request-id": authorization.requestId } },
  );
}

export async function POST(request: Request, context: RouteContext) {
  const { stallSlug } = await context.params;
  const pilotStart = request.headers.has("x-print-timing-nonce") && pilotScopeUntil(stallSlug, true)
    ? performance.now() : undefined;
  const authorization = await authorizeApiRequest(request, stallSlug, "MANAGE_PRINT_QUEUE");
  if (!authorization.ok) return authorization.response;
  if (!validateCsrf(request, authorization.principal)) {
    return NextResponse.json(
      { error: "安全驗證已失效，請重新整理後再試。" },
      { status: 403, headers: { "x-request-id": authorization.requestId } },
    );
  }
  const body = await readJson(request, authorization.requestId);
  if (body.error) return body.error;
  const parsed = printQueueCommandSchema.safeParse(body.data);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "列印工作資料格式不正確。" },
      { status: 400, headers: { "x-request-id": authorization.requestId } },
    );
  }

  const command = parsed.data;
  const pilot = command.operation === "CLAIM_NEXT" || (command.operation === "CLAIM" && request.headers.get("x-print-response") === "ticket")
    ? claimPilot(request, stallSlug,
      authorization.roles.some((role) => role !== "KITCHEN" && hasPermission(role, "MANAGE_PRINT_QUEUE")),
      pilotStart)
    : undefined;
  const finishPilotResponse = (response: NextResponse) => pilot?.finish(response) ?? response;
  const ticketOnly = command.operation === "CLAIM_NEXT" || (command.operation === "CLAIM" && request.headers.get("x-print-response") === "ticket");
  const organizationId = authorization.stall.organizationId;
  const stallId = authorization.stall.id;
  try {
    if (command.operation === "WEBPRNT_DIAGNOSTIC") {
      const printer = await prisma.printer.findFirst({
        where: { id: command.printerId, organizationId, stallId, isEnabled: true, connectionType: "WEBPRNT_BLUETOOTH" },
        select: { id: true },
      });
      if (!printer) throw new PrintQueueNotFoundError();
      const limit = await checkRateLimit({
        scope: "webprnt-diagnostic", identifier: `${organizationId}:${stallId}:${authorization.principal.user.id}`,
        limit: 6, windowMs: 60_000,
      });
      if (!limit.allowed) return NextResponse.json({ error: "DIAGNOSTIC_RATE_LIMITED" }, {
        status: 429, headers: { "retry-after": String(limit.retryAfterSeconds), "x-request-id": authorization.requestId },
      });
      await recordAuditEvent({
        organizationId, stallId, actorProfileId: authorization.principal.user.id,
        action: "PRINT_QUEUE_WEBPRNT_DIAGNOSTIC", entityType: "PRINTER", entityId: printer.id,
        outcome: "FAILURE", requestId: authorization.requestId,
        metadata: {
          source: "CLIENT_REPORTED", phase: command.phase, code: command.code,
          ...(command.traderCode ? { traderCode: command.traderCode } : {}),
          ...(command.traderStatus ? { traderStatus: command.traderStatus } : {}),
          ...(command.httpStatus !== undefined ? { httpStatus: command.httpStatus } : {}),
        },
      });
      return NextResponse.json({ recorded: true }, { headers: { "x-request-id": authorization.requestId } });
    }
    if (capabilityGatedOperations.has(command.operation)) {
      const featureStart = pilot && performance.now();
      await entitlementService.assertFeatureEnabled(organizationId, "PRINTER_INTEGRATION");
      const settings = await prisma.stallOrderingSettings.findFirst({
        where: { organizationId, stallId },
        select: { printModuleEnabled: true },
      });
      if (featureStart !== undefined) pilot?.since("feature", featureStart);
      if (!settings?.printModuleEnabled) {
        return NextResponse.json(
          { error: "列印模組目前未啟用。", code: "PRINT_MODULE_DISABLED" },
          { status: 409, headers: { "x-request-id": authorization.requestId } },
        );
      }
    }

    if (command.operation === "REFRESH") {
      await reconcileStalePrintJobs(stallId, organizationId);
      return NextResponse.json(
        { state: request.headers.get("x-print-response") === "agent"
          ? await getAutoPrintState(stallId, organizationId)
          : await getPrintQueueState(stallId, organizationId) },
        { headers: { "cache-control": "no-store", "x-request-id": authorization.requestId } },
      );
    }

    if (command.operation === "AUTHORIZE_CASH_DRAWER") {
      const printer = await prisma.printer.findFirst({
        where: {
          id: command.printerId,
          organizationId,
          stallId,
          isEnabled: true,
          connectionType: "WEBPRNT_BLUETOOTH",
        },
        select: { id: true },
      });
      if (!printer) throw new PrintQueueNotFoundError();
      try {
        await verifyManagerAuthorization({
          stallId,
          actorProfileId: authorization.principal.user.id,
          actorRoles: authorization.roles,
          operation: "OPEN_CASH_DRAWER",
          authorizationCode: command.managerAuthorizationCode,
        });
      } catch (error) {
        if (!(error instanceof ManagerAuthorizationError)) throw error;
        await recordAuditEvent({
          organizationId,
          stallId,
          actorProfileId: authorization.principal.user.id,
          action: "PRINT_QUEUE_AUTHORIZE_CASH_DRAWER",
          entityType: "PRINTER",
          entityId: printer.id,
          outcome: "DENIED",
          requestId: authorization.requestId,
          ipHash: hashClientIp(request),
          metadata: { reason: error.code },
        });
        return managerAuthorizationErrorResponse(error, authorization.requestId);
      }
      await recordAuditEvent({
        organizationId,
        stallId,
        actorProfileId: authorization.principal.user.id,
        action: "PRINT_QUEUE_AUTHORIZE_CASH_DRAWER",
        entityType: "PRINTER",
        entityId: printer.id,
        outcome: "SUCCESS",
        requestId: authorization.requestId,
        ipHash: hashClientIp(request),
      });
      return NextResponse.json(
        { state: await getPrintQueueState(stallId, organizationId), entityId: printer.id },
        { headers: { "cache-control": "no-store", "x-request-id": authorization.requestId } },
      );
    }

    const drawerScope = { organizationId, stallId, actorProfileId: authorization.principal.user.id, requestId: authorization.requestId };
    if (command.operation === "DRAWER_RESULT") {
      const recorded = await prisma.$transaction(tx => recordDrawerResult(tx, drawerScope, command.claimId, command.result));
      return NextResponse.json({ recorded }, { status: recorded ? 200 : 409, headers: { "cache-control": "no-store" } });
    }

    let orderId: string | undefined;
    let drawerClaimId: string | undefined;
    let printPayload: PrintTicketPayload | undefined;
    let hasMore = false;
    let cloudPrntSetup: CloudPrntSetup | undefined;
    const transactionOptions = serializableOperations.has(command.operation)
      ? { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      : undefined;
    const execute = async (transaction: Transaction) => {
      if (command.operation === "REGISTER_PRINTER") {
        const credential = command.connectionType === "CLOUDPRNT"
          ? createCloudPrntCredential()
          : null;
        if (credential) cloudPrntSetup = buildCloudPrntSetup(credential, request);
        const printer = await transaction.printer.create({
          data: {
            organizationId,
            stallId,
            name: command.name,
            connectionType: command.connectionType,
            model: command.model,
            paperWidthMm: command.paperWidthMm,
            autoDetectEnabled: command.autoDetectEnabled,
            openCashDrawerOnCashPayment: command.openCashDrawerOnCashPayment,
            ...(credential ? {
              deviceId: credential.deviceId,
              deviceTokenHash: credential.deviceTokenHash,
              credentialVersion: 1,
              credentialRotatedAt: new Date(),
            } : {}),
          },
        });
        return printer.id;
      }
      if (command.operation === "UPDATE_PRINTER") {
        const printer = await findScopedPrinter(transaction, command.printerId, organizationId, stallId);
        const nextConnectionType = command.connectionType ?? printer.connectionType;
        const isDisabling = printer.isEnabled && !command.isEnabled;
        if (nextConnectionType !== printer.connectionType || isDisabling) {
          const inFlightJobs = await transaction.printJob.count({
            where: { organizationId, stallId, printerId: printer.id, status: "PRINTING" },
          });
          if (inFlightJobs > 0) throw new PrintQueueConflictError("PRINTER_HAS_IN_FLIGHT_JOBS");
        }
        if (nextConnectionType === "CLOUDPRNT") {
          const manualRules = await transaction.printRule.count({
            where: {
              organizationId,
              stallId,
              printerId: printer.id,
              deletedAt: null,
              isEnabled: true,
              autoPrint: false,
            },
          });
          if (manualRules > 0) throw new PrintQueueConflictError("CLOUDPRNT_MANUAL_RULES_EXIST");
        }
        const needsCloudPrntCredential = nextConnectionType === "CLOUDPRNT"
          && (printer.connectionType !== "CLOUDPRNT" || !printer.deviceId || !printer.deviceTokenHash);
        const credential = needsCloudPrntCredential
          ? printer.deviceId
            ? rotateCloudPrntCredential(printer.deviceId)
            : createCloudPrntCredential()
          : null;
        if (credential) cloudPrntSetup = buildCloudPrntSetup(credential, request);
        await transaction.printer.update({
          where: { id: printer.id },
          data: {
            name: command.name,
            isEnabled: command.isEnabled,
            ...(command.connectionType ? { connectionType: command.connectionType } : {}),
            ...(command.model ? { model: command.model } : {}),
            ...(command.paperWidthMm ? { paperWidthMm: command.paperWidthMm } : {}),
            ...(command.autoDetectEnabled !== undefined ? { autoDetectEnabled: command.autoDetectEnabled } : {}),
            ...(command.openCashDrawerOnCashPayment !== undefined
              ? { openCashDrawerOnCashPayment: command.openCashDrawerOnCashPayment }
              : {}),
            ...(credential ? {
              deviceId: credential.deviceId,
              deviceTokenHash: credential.deviceTokenHash,
              credentialVersion: { increment: 1 },
              credentialRotatedAt: new Date(),
            } : {}),
          },
        });
        return printer.id;
      }
      if (command.operation === "ROTATE_CLOUDPRNT_TOKEN") {
        const printer = await findScopedPrinter(transaction, command.printerId, organizationId, stallId);
        if (printer.connectionType !== "CLOUDPRNT") {
          throw new PrintQueueConflictError("CLOUDPRNT_PRINTER_REQUIRED");
        }
        const credential = printer.deviceId
          ? rotateCloudPrntCredential(printer.deviceId)
          : createCloudPrntCredential();
        cloudPrntSetup = buildCloudPrntSetup(credential, request);
        await transaction.printer.update({
          where: { id: printer.id },
          data: {
            deviceId: credential.deviceId,
            deviceTokenHash: credential.deviceTokenHash,
            credentialVersion: { increment: 1 },
            credentialRotatedAt: new Date(),
          },
        });
        return printer.id;
      }
      if (command.operation === "HEARTBEAT") {
        const changed = await transaction.printer.updateMany({
          where: { id: command.printerId, organizationId, stallId, isEnabled: true },
          data: { lastSeenAt: new Date() },
        });
        if (changed.count !== 1) throw new PrintQueueNotFoundError();
        return command.printerId;
      }
      if (command.operation === "TEST_PRINTER") {
        const printer = await findScopedPrinter(transaction, command.printerId, organizationId, stallId);
        if (!printer.isEnabled) throw new PrintQueueConflictError();
        printPayload = createPrinterTestPayload({
          stallName: authorization.stall.name,
          printerName: printer.name,
          model: printer.model,
          connectionLabel: connectionLabel(printer.connectionType),
          paperWidthMm: normalizePaperWidth(printer.paperWidthMm),
          printedAt: new Date(),
          timeZone: authorization.stall.timezone,
        });
        return printer.id;
      }
      if (command.operation === "CREATE_RULE") {
        const ruleCount = await transaction.printRule.count({
          where: { organizationId, stallId, deletedAt: null },
        });
        if (ruleCount >= MAX_PRINT_RULES_PER_STALL) {
          throw new PrintQueueConflictError("PRINT_RULE_LIMIT_REACHED");
        }
        await assertRuleScope(transaction, command.rule, organizationId, stallId);
        const rule = await transaction.printRule.create({
          data: { organizationId, stallId, ...command.rule },
        });
        return rule.id;
      }
      if (command.operation === "UPDATE_RULE") {
        const existing = await transaction.printRule.findFirst({
          where: { id: command.ruleId, organizationId, stallId, deletedAt: null },
          select: { id: true },
        });
        if (!existing) throw new PrintQueueNotFoundError();
        await assertRuleScope(transaction, command.rule, organizationId, stallId);
        await transaction.printRule.update({
          where: { id: existing.id },
          data: command.rule,
        });
        return existing.id;
      }
      if (command.operation === "DELETE_RULE") {
        const existing = await transaction.printRule.findFirst({
          where: { id: command.ruleId, organizationId, stallId, deletedAt: null },
          select: { id: true },
        });
        if (!existing) throw new PrintQueueNotFoundError();
        await transaction.printJob.updateMany({
          where: {
            organizationId,
            stallId,
            printRuleId: existing.id,
            status: { in: ["PENDING", "FAILED"] },
          },
          data: { status: "CANCELLED", nextRetryAt: null },
        });
        await transaction.printRule.update({
          where: { id: existing.id },
          data: { isEnabled: false, deletedAt: new Date() },
        });
        return existing.id;
      }
      if (command.operation === "QUEUE") {
        const order = await transaction.order.findFirst({
          where: { id: command.orderId, organizationId, stallId },
          select: { id: true },
        });
        if (!order) throw new PrintQueueNotFoundError();
        const existing = await transaction.printJob.findFirst({
          where: { orderId: order.id, reprintOfId: null, amendmentId: null },
          select: { id: true },
        });
        if (existing) return existing.id;
        const configuredRules = await transaction.printRule.count({
          where: { organizationId, stallId, deletedAt: null },
        });
        if (configuredRules > 0) return order.id;
        const printer = await transaction.printer.findFirst({
          where: { organizationId, stallId, isEnabled: true },
          orderBy: [{ lastSeenAt: "desc" }, { createdAt: "asc" }],
        });
        const job = await transaction.printJob.create({
          data: {
            organizationId,
            stallId,
            orderId: order.id,
            printerId: printer?.id,
            requestedById: authorization.principal.user.id,
          },
        });
        return job.id;
      }
      if (command.operation === "QUEUE_RECEIPT") {
        const order = await transaction.order.findFirst({
          where: { id: command.orderId, organizationId, stallId },
          select: { id: true },
        });
        if (!order) throw new PrintQueueNotFoundError();
        const existing = await transaction.printJob.findFirst({
          where: { orderId: order.id, organizationId, stallId, documentType: "CUSTOMER_RECEIPT", amendmentId: null },
          orderBy: { createdAt: "desc" },
        });
        if (existing) {
          const hasAmendment = await transaction.printJob.count({ where: { orderId: order.id, amendmentId: { not: null } } }) > 0;
          const assignedPrinter = existing.printerId
            ? await transaction.printer.findFirst({ where: { id: existing.printerId, organizationId, stallId, isEnabled: true } })
            : null;
          const fallbackPrinter = assignedPrinter ?? await transaction.printer.findFirst({
            where: { organizationId, stallId, isEnabled: true },
            orderBy: [{ lastSeenAt: "desc" }, { createdAt: "asc" }],
          });
          const reprint = await transaction.printJob.create({
            data: {
              organizationId,
              stallId,
              orderId: order.id,
              printerId: fallbackPrinter?.id,
              printRuleId: existing.printRuleId,
              requestedById: authorization.principal.user.id,
              reprintOfId: existing.id,
              documentType: "CUSTOMER_RECEIPT",
              copies: existing.copies,
              payload: hasAmendment || existing.payload === null ? undefined : existing.payload,
              templateVersion: hasAmendment ? undefined : existing.templateVersion,
            },
          });
          return reprint.id;
        }
        const receiptRule = await transaction.printRule.findFirst({
          where: {
            organizationId,
            stallId,
            documentType: "CUSTOMER_RECEIPT",
            isEnabled: true,
            deletedAt: null,
            printer: { isEnabled: true },
          },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: { id: true, printerId: true, copies: true },
        });
        if (!receiptRule) throw new PrintQueueConflictError("CUSTOMER_RECEIPT_RULE_REQUIRED");
        const job = await transaction.printJob.create({
          data: {
            organizationId,
            stallId,
            orderId: order.id,
            printerId: receiptRule.printerId,
            printRuleId: receiptRule.id,
            requestedById: authorization.principal.user.id,
            documentType: "CUSTOMER_RECEIPT",
            copies: receiptRule.copies,
          },
        });
        return job.id;
      }

      const automaticPrinter = command.operation === "CLAIM_NEXT"
        ? await findScopedPrinter(transaction, command.printerId, organizationId, stallId) : null;
      if (automaticPrinter && (!automaticPrinter.isEnabled || !automaticPrinter.autoDetectEnabled
        || automaticPrinter.connectionType !== "WEBPRNT_BLUETOOTH")) throw new PrintQueueConflictError();

      // Look ahead by one in the existing ordered read. Only the first row is leased.
      const candidates = command.operation === "CLAIM_NEXT"
        ? await transaction.printJob.findMany({
          take: 2,
          where: {
            organizationId, stallId, status: "PENDING", attemptCount: { lt: transaction.printJob.fields.maxAttempts },
            OR: [{ printerId: command.printerId }, { printerId: null }],
            printRule: { is: { organizationId, stallId, printerId: command.printerId, autoPrint: true, isEnabled: true, deletedAt: null } },
          },
          orderBy: [{ queuedAt: "asc" }, { id: "asc" }],
        })
        : [await transaction.printJob.findFirst({ where: { id: command.jobId, organizationId, stallId } })];
      const job = candidates[0];
      hasMore = candidates.length > 1;
      if (!job) {
        if (command.operation === "CLAIM_NEXT") return null;
        throw new PrintQueueNotFoundError();
      }

      if (command.operation === "CLAIM" || command.operation === "CLAIM_NEXT") {
        const printer = automaticPrinter ?? await findScopedPrinter(transaction, command.printerId, organizationId, stallId);
        if (!printer.isEnabled || (job.printerId && job.printerId !== printer.id)) {
          throw new PrintQueueConflictError();
        }
        if (printer.connectionType === "CLOUDPRNT") {
          throw new PrintQueueConflictError("CLOUDPRNT_DEVICE_CLAIM_REQUIRED");
        }
        if (job.printRuleId && command.operation === "CLAIM") {
          const activeRule = await transaction.printRule.findFirst({
            where: {
              id: job.printRuleId,
              organizationId,
              stallId,
              deletedAt: null,
              isEnabled: true,
            },
            select: { id: true },
          });
          if (!activeRule) throw new PrintQueueConflictError("PRINT_RULE_INACTIVE");
        }
        const changed = await transaction.printJob.updateMany({
          where: { id: job.id, status: { in: ["PENDING", "FAILED"] }, attemptCount: { lt: job.maxAttempts } },
          data: {
            status: "PRINTING",
            printerId: printer.id,
            attemptCount: { increment: 1 },
            printingAt: new Date(),
            lastError: null,
            nextRetryAt: null,
          },
        });
        if (changed.count !== 1) throw new PrintQueueConflictError();
        pilot?.job(job);
        if (ticketOnly && printer.openCashDrawerOnCashPayment && !job.attemptCount && (!job.reprintOfId || job.isRoutingCopy)) {
          orderId = job.orderId;
        }
        if (ticketOnly) {
          const stored = printTicketPayloadSchema.safeParse(job.payload);
          if (stored.success) printPayload = stored.data;
        }
        if (ticketOnly) {
          await transaction.printer.update({ where: { id: printer.id }, data: { lastSeenAt: new Date() } });
        }
      } else if (command.operation === "SUCCESS") {
        const changed = await transaction.printJob.updateMany({
          where: { id: job.id, status: "PRINTING" },
          data: { status: "SUCCEEDED", printedAt: new Date(), lastError: null, nextRetryAt: null },
        });
        if (changed.count !== 1) throw new PrintQueueConflictError();
        await completeStreamlinedOrderAfterPrint(transaction, job.id);
        if (command.drawerOrderId) {
          drawerClaimId = await claimCashDrawer(transaction, drawerScope, job, command.drawerOrderId);
        }
      } else if (command.operation === "FAIL") {
        const changed = await transaction.printJob.updateMany({
          where: { id: job.id, status: "PRINTING" },
          data: {
            status: "FAILED",
            lastError: command.error,
            nextRetryAt: command.error !== "PRINT_RESULT_UNKNOWN" && job.attemptCount < job.maxAttempts ? new Date(Date.now() + 30_000) : null,
          },
        });
        if (changed.count !== 1) throw new PrintQueueConflictError();
      } else if (command.operation === "RETRY") {
        const changed = await transaction.printJob.updateMany({
          where: { id: job.id, status: "FAILED", attemptCount: { lt: job.maxAttempts } },
          data: { status: "PENDING", lastError: null, nextRetryAt: null, printingAt: null },
        });
        if (changed.count !== 1) throw new PrintQueueConflictError();
      } else if (command.operation === "REPRINT") {
        const assignedPrinter = job.printerId
          ? await transaction.printer.findFirst({ where: { id: job.printerId, organizationId, stallId, isEnabled: true } })
          : null;
        const fallbackPrinter = assignedPrinter ?? await transaction.printer.findFirst({
          where: { organizationId, stallId, isEnabled: true },
          orderBy: [{ lastSeenAt: "desc" }, { createdAt: "asc" }],
        });
        const reprint = await transaction.printJob.create({
          data: {
            organizationId,
            stallId,
            orderId: job.orderId,
            printerId: fallbackPrinter?.id,
            printRuleId: job.printRuleId,
            requestedById: authorization.principal.user.id,
            reprintOfId: job.id,
            amendmentId: job.amendmentId,
            documentType: job.documentType,
            copies: job.copies,
            payload: job.payload === null ? undefined : job.payload,
            templateVersion: job.templateVersion,
          },
        });
        return reprint.id;
      } else {
        const changed = await transaction.printJob.updateMany({
          where: { id: job.id, status: { in: ["PENDING", "FAILED"] } },
          data: { status: "CANCELLED", nextRetryAt: null },
        });
        if (changed.count !== 1) throw new PrintQueueConflictError();
      }
      return job.id;
    };
    const transactionStart = pilot && performance.now();
    const entityId = pilot
      ? await prisma.$transaction(async (transaction) => {
        const started = performance.now();
        try {
          return await execute(transaction);
        } finally {
          pilot.since("txn_body", started);
        }
      }, transactionOptions).finally(() => pilot.since("txn", transactionStart!))
      : await prisma.$transaction(execute, transactionOptions);

    if (entityId === null) {
      return finishPilotResponse(NextResponse.json({ entityId: null }, { headers: { "cache-control": "no-store", "x-request-id": authorization.requestId } }));
    }
    if (!printPayload && (command.operation === "CLAIM" || command.operation === "CLAIM_NEXT")) {
      const payloadStart = pilot && performance.now();
      const claimedJob = await prisma.printJob.findFirst({
        where: {
          id: entityId,
          organizationId,
          stallId,
          printerId: command.printerId,
          status: "PRINTING",
        },
        select: {
          attemptCount: true,
          maxAttempts: true,
          ...printJobTicketSelect,
        },
      });
      if (!claimedJob) throw new PrintQueueConflictError();
      try {
        printPayload = await resolvePrintJobTicketPayload(claimedJob);
      } catch (error) {
        await prisma.printJob.updateMany({
          where: { id: entityId, organizationId, stallId, status: "PRINTING" },
          data: {
            status: "FAILED",
            lastError: "列印資料建立失敗",
            nextRetryAt: claimedJob.attemptCount < claimedJob.maxAttempts
              ? new Date(Date.now() + 30_000)
              : null,
          },
        });
        throw error;
      } finally {
        if (payloadStart !== undefined) pilot?.since("payload", payloadStart);
      }
    }

    if (command.operation !== "HEARTBEAT") {
      const auditStart = pilot && performance.now();
      const audit = () => recordAuditEvent({
        organizationId,
        stallId,
        actorProfileId: authorization.principal.user.id,
        action: `PRINT_QUEUE_${command.operation}`,
        entityType: auditEntityType(command.operation),
        entityId,
        outcome: "SUCCESS",
        requestId: authorization.requestId,
        ipHash: hashClientIp(request),
      });
      if (ticketOnly) after(audit);
      else await audit();
      if (auditStart !== undefined) pilot?.since("audit", auditStart);
    }
    const acknowledgementOnly = request.headers.get("x-print-response") === "ack"
      && (command.operation === "HEARTBEAT" || command.operation === "SUCCESS" || command.operation === "FAIL");
    return finishPilotResponse(NextResponse.json(
      {
        ...(ticketOnly || acknowledgementOnly ? {} : { state: await getPrintQueueState(stallId, organizationId) }),
        entityId,
        ...(orderId ? { orderId } : {}),
        ...(drawerClaimId ? { drawerClaimId } : {}),
        ...(printPayload ? { printPayload } : {}),
        ...(hasMore ? { hasMore: true } : {}),
        ...(cloudPrntSetup ? { cloudPrntSetup } : {}),
      },
      { headers: { "cache-control": "no-store", "x-request-id": authorization.requestId } },
    ));
  } catch (error) {
    const entitlementResponse = entitlementErrorResponse(error, authorization.requestId);
    if (entitlementResponse) return finishPilotResponse(entitlementResponse);
    const duplicate = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
    const serializationConflict = error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
    const notFound = error instanceof PrintQueueNotFoundError;
    const conflict = error instanceof PrintQueueConflictError || serializationConflict;
    const conflictMessage = error instanceof PrintQueueConflictError
      ? error.code === "PRINT_RULE_LIMIT_REACHED"
        ? `每個攤位最多可設定 ${MAX_PRINT_RULES_PER_STALL} 筆列印規則。`
        : error.code === "CLOUDPRNT_AUTOPRINT_REQUIRED"
          ? "CloudPRNT 為自動接單模式，列印規則必須啟用自動列印。"
          : error.code === "CLOUDPRNT_MANUAL_RULES_EXIST"
            ? "切換至 CloudPRNT 前，請先將該印表機的手動列印規則改為自動列印或刪除規則。"
            : error.code === "PRINTER_HAS_IN_FLIGHT_JOBS"
              ? "印表機仍有列印中的工作，請完成或處理後再切換連線方式。"
              : error.code === "CLOUDPRNT_DEVICE_CLAIM_REQUIRED"
                ? "CloudPRNT 工作必須由印表機接單，不可由瀏覽器重複領取。"
                : error.code === "CLOUDPRNT_PRINTER_REQUIRED"
                  ? "只有 CloudPRNT 印表機可以產生或重設裝置密碼。"
                  : error.code === "PRINT_RULE_INACTIVE"
                    ? "列印規則已停用或刪除，請重新整理列印佇列。"
                    : error.code === "CUSTOMER_RECEIPT_RULE_REQUIRED"
                      ? "請先在列印設定建立並啟用顧客收據規則。"
          : "列印設定或工作已被其他裝置變更，請重新整理。"
      : serializationConflict
        ? "列印設定同時被其他裝置更新，請重新整理後再試。"
        : "";
    return finishPilotResponse(NextResponse.json(
      {
        error: duplicate
          ? "印表機或列印規則名稱已存在。"
          : notFound
            ? "找不到指定的印表機、規則、訂單或列印工作。"
            : conflict
              ? conflictMessage
              : "目前無法更新列印工作。",
      },
      { status: duplicate || conflict ? 409 : notFound ? 404 : 500, headers: { "x-request-id": authorization.requestId } },
    ));
  }
}

async function findScopedPrinter(
  transaction: Transaction,
  printerId: string,
  organizationId: string,
  stallId: string,
) {
  const printer = await transaction.printer.findFirst({
    where: { id: printerId, organizationId, stallId },
  });
  if (!printer) throw new PrintQueueNotFoundError();
  return printer;
}

async function assertRuleScope(
  transaction: Transaction,
  rule: Extract<PrintQueueCommand, { operation: "CREATE_RULE" }>["rule"],
  organizationId: string,
  stallId: string,
) {
  const printer = await findScopedPrinter(transaction, rule.printerId, organizationId, stallId);
  if (printer.connectionType === "CLOUDPRNT" && !rule.autoPrint) {
    throw new PrintQueueConflictError("CLOUDPRNT_AUTOPRINT_REQUIRED");
  }
  const categoryIds = [...new Set(rule.productCategoryIds)];
  const groupIds = [...new Set(rule.productGroupIds)];
  const [categoryCount, groupCount] = await Promise.all([
    transaction.productCategory.count({ where: { organizationId, id: { in: categoryIds } } }),
    transaction.productGroup.count({ where: { organizationId, id: { in: groupIds } } }),
  ]);
  if (categoryCount !== categoryIds.length || groupCount !== groupIds.length) {
    throw new PrintQueueNotFoundError();
  }
}

function normalizePaperWidth(value: number): PrintPaperWidth {
  return value === 80 ? 80 : 58;
}

function connectionLabel(type: "WEBPRNT_BLUETOOTH" | "CLOUDPRNT" | "SYSTEM_PRINT") {
  if (type === "WEBPRNT_BLUETOOTH") return "iPad USB／藍牙（Star WebPRNT）";
  if (type === "CLOUDPRNT") return "Ethernet CloudPRNT";
  return "系統列印對話框";
}

function auditEntityType(operation: PrintQueueCommand["operation"]) {
  if (operation === "TEST_PRINTER") return "PRINTER";
  if (operation === "AUTHORIZE_CASH_DRAWER") return "PRINTER";
  if (operation === "ROTATE_CLOUDPRNT_TOKEN") return "PRINTER";
  if (operation.includes("RULE")) return "PRINT_RULE";
  if (operation.includes("PRINTER")) return "PRINTER";
  return "PRINT_JOB";
}

function buildCloudPrntSetup(
  credential: CloudPrntCredential,
  request: Request,
): CloudPrntSetup {
  let serverUrl: string;
  try {
    serverUrl = cloudPrntServerUrl(credential.deviceId);
  } catch (error) {
    if (process.env.NODE_ENV === "production") throw error;
    serverUrl = `${new URL(request.url).origin}/api/cloudprnt/v1/${credential.deviceId}`;
  }
  return {
    serverUrl,
    deviceId: credential.deviceId,
    deviceToken: credential.deviceToken,
    pollingIntervalSeconds: 5,
    responseTimeoutSeconds: 60,
  };
}

function managerAuthorizationErrorResponse(error: ManagerAuthorizationError, requestId: string) {
  const messages: Record<ManagerAuthorizationError["code"], string> = {
    CODE_REQUIRED: "請由經理或老闆輸入管理授權碼。",
    CODE_NOT_CONFIGURED: "尚未設定管理授權碼，請先至安全與訂單限制設定。",
    INVALID_CODE: "管理授權碼不正確。",
    RATE_LIMITED: "管理授權碼嘗試過多，請稍後再試。",
  };
  return NextResponse.json(
    { error: messages[error.code], code: error.code },
    { status: error.code === "RATE_LIMITED" ? 429 : 403, headers: { "x-request-id": requestId } },
  );
}
