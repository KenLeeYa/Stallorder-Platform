import "server-only";

import type { Prisma, UserRole } from "@prisma/client";
import { calculateOrderDiscount, paymentMethodForKind } from "@/lib/checkout";
import { resolveDiscountApproval } from "@/lib/discount-approval";
import { prisma } from "@/lib/prisma";

export type StaffCheckoutInput = {
  paymentOptionId?: string | null;
  discountOptionId?: string | null;
  cashReceived?: number | null;
  discountApprovalReason?: string | null;
  managerEmail?: string | null;
  managerPassword?: string | null;
  managerAuthorizationCode?: string | null;
};

export class StaffCheckoutError extends Error {
  constructor(public readonly code:
    | "PAYMENT_REQUIRED"
    | "PAYMENT_INVALID"
    | "DISCOUNT_DISABLED"
    | "DISCOUNT_INVALID"
    | "DISCOUNT_NOT_APPLICABLE"
    | "INSUFFICIENT_CASH") {
    super(code);
  }
}

type CheckoutContext = {
  organizationId: string;
  stallId: string;
  actorProfileId: string;
  actorRoles: readonly UserRole[];
  request: StaffCheckoutInput;
};

function findDiscount(client: Prisma.TransactionClient, input: CheckoutContext, id: string) {
  return client.discountOption.findFirst({
    where: {
      id,
      stallId: input.stallId,
      organizationId: input.organizationId,
      isEnabled: true,
    },
    select: { id: true, name: true, rateBps: true },
  });
}

function approveDiscount(input: CheckoutContext, rateBps: number, thresholdBps: number) {
  return resolveDiscountApproval({
    organizationId: input.organizationId,
    stallId: input.stallId,
    actorProfileId: input.actorProfileId,
    actorRoles: input.actorRoles,
    discountRateBps: rateBps,
    thresholdBps,
    reason: input.request.discountApprovalReason,
    managerEmail: input.request.managerEmail,
    managerPassword: input.request.managerPassword,
    managerAuthorizationCode: input.request.managerAuthorizationCode,
  });
}

// Manager authorization uses separate rate-limit writes and password verification.
// Never hold the order transaction open for it. Recheck the policy before use.
export async function preflightStaffDiscount(input: CheckoutContext) {
  const id = input.request.discountOptionId;
  if (!id) throw new StaffCheckoutError("DISCOUNT_INVALID");
  const [settings, discount] = await Promise.all([
    prisma.stallOrderingSettings.findUnique({
      where: { stallId: input.stallId },
      select: { discountModuleEnabled: true, discountApprovalThresholdBps: true },
    }),
    findDiscount(prisma, input, id),
  ]);
  if (!settings?.discountModuleEnabled) throw new StaffCheckoutError("DISCOUNT_DISABLED");
  if (!discount) throw new StaffCheckoutError("DISCOUNT_INVALID");
  const approval = await approveDiscount(input, discount.rateBps, settings.discountApprovalThresholdBps);
  return (currentId: string, rate: number, threshold: number) => {
    if (currentId !== id || rate !== discount.rateBps || threshold !== settings.discountApprovalThresholdBps) {
      throw new StaffCheckoutError("DISCOUNT_INVALID");
    }
    return approval;
  };
}

export async function resolveStaffCheckout(input: CheckoutContext & {
  approvedDiscount?: Awaited<ReturnType<typeof preflightStaffDiscount>>;
  subtotals: readonly number[];
  discountEligibleSubtotals: readonly number[];
  currentTotals?: readonly number[];
  settings?: {
    paymentModuleEnabled: boolean;
    discountModuleEnabled: boolean;
    discountApprovalThresholdBps: number | null;
  };
}, client: Prisma.TransactionClient = prisma) {
  const settings = input.settings ?? await client.stallOrderingSettings.findUnique({
    where: { stallId: input.stallId },
    select: {
      paymentModuleEnabled: true,
      discountModuleEnabled: true,
      discountApprovalThresholdBps: true,
    },
  });
  const paymentModuleEnabled = settings?.paymentModuleEnabled ?? false;
  const discountModuleEnabled = settings?.discountModuleEnabled ?? false;

  const requestedPaymentOptionId = input.request.paymentOptionId ?? null;
  if (paymentModuleEnabled && !requestedPaymentOptionId) {
    throw new StaffCheckoutError("PAYMENT_REQUIRED");
  }
  const paymentOption = requestedPaymentOptionId
    ? await client.paymentOption.findFirst({
        where: {
          id: requestedPaymentOptionId,
          stallId: input.stallId,
          organizationId: input.organizationId,
          isEnabled: true,
        },
        select: { id: true, name: true, kind: true },
      })
    : await client.paymentOption.findFirst({
        where: {
          stallId: input.stallId,
          organizationId: input.organizationId,
          kind: "CASH",
          isEnabled: true,
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: { id: true, name: true, kind: true },
      });
  if (requestedPaymentOptionId && !paymentOption) throw new StaffCheckoutError("PAYMENT_INVALID");

  const requestedDiscountOptionId = input.request.discountOptionId ?? null;
  if (!discountModuleEnabled && requestedDiscountOptionId) {
    throw new StaffCheckoutError("DISCOUNT_DISABLED");
  }
  const discount = requestedDiscountOptionId
    ? await findDiscount(client, input, requestedDiscountOptionId)
    : null;
  if (requestedDiscountOptionId && !discount) throw new StaffCheckoutError("DISCOUNT_INVALID");

  if (
    input.discountEligibleSubtotals.length !== input.subtotals.length
    || (input.currentTotals && input.currentTotals.length !== input.subtotals.length)
  ) {
    throw new StaffCheckoutError("DISCOUNT_INVALID");
  }
  const discountEligibleSubtotal = input.discountEligibleSubtotals.reduce((sum, amount) => sum + amount, 0);
  if (discount && discountEligibleSubtotal === 0) {
    throw new StaffCheckoutError("DISCOUNT_NOT_APPLICABLE");
  }
  const rateBps = discount?.rateBps ?? 10_000;
  const perOrderAmounts = input.subtotals.map((subtotal, index) => {
    const eligibleSubtotal = input.discountEligibleSubtotals[index];
    let discounted;
    try {
      discounted = calculateOrderDiscount(subtotal, eligibleSubtotal, rateBps);
    } catch {
      throw new StaffCheckoutError("DISCOUNT_INVALID");
    }
    if (discount || !input.currentTotals) return discounted;

    const currentTotal = input.currentTotals[index];
    if (!Number.isInteger(currentTotal) || currentTotal < 0 || currentTotal > subtotal) {
      throw new StaffCheckoutError("DISCOUNT_INVALID");
    }
    return {
      subtotal,
      discountEligibleSubtotal: eligibleSubtotal,
      discountAmount: subtotal - currentTotal,
      total: currentTotal,
      cashReceived: currentTotal,
      changeAmount: 0,
    };
  });
  const subtotal = input.subtotals.reduce((total, amount) => total + amount, 0);
  const total = perOrderAmounts.reduce((sum, amount) => sum + amount.total, 0);
  const discountAmount = subtotal - total;
  const paymentKind = paymentOption?.kind ?? "CASH";
  const usesCash = paymentKind === "CASH";
  const cashReceived = usesCash ? input.request.cashReceived ?? total : null;
  if (cashReceived !== null && cashReceived < total) throw new StaffCheckoutError("INSUFFICIENT_CASH");

  const threshold = settings?.discountApprovalThresholdBps ?? 8000;
  const approval = discount
    ? input.approvedDiscount
      ? input.approvedDiscount(discount.id, discount.rateBps, threshold)
      : await approveDiscount(input, discount.rateBps, threshold)
    : { approvedById: null, reason: null };

  return {
    paymentOptionId: paymentOption?.id ?? null,
    method: paymentMethodForKind(paymentKind),
    methodLabel: paymentOption?.name ?? "現金",
    discountOptionId: discount?.id ?? null,
    discountLabel: discount?.name ?? null,
    discountRateBps: discount?.rateBps ?? null,
    discountAmount,
    discountEligibleSubtotal,
    subtotal,
    total,
    cashReceived,
    changeAmount: cashReceived === null ? null : cashReceived - total,
    discountAppliedById: discount ? input.actorProfileId : null,
    discountApprovedById: approval.approvedById,
    discountApprovalReason: approval.reason,
    perOrderAmounts,
  };
}
