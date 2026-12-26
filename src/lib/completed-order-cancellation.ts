import type { PaymentStatus } from "@prisma/client";

export function requiresPaymentResolution(order: {
  paymentStatus: PaymentStatus;
  payment: { status: PaymentStatus } | null;
}) {
  return order.paymentStatus === "PAID" || order.paymentStatus === "PENDING_RECONCILIATION"
    || order.payment?.status === "PAID" || order.payment?.status === "PENDING_RECONCILIATION";
}
