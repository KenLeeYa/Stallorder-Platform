import type { Prisma } from "@prisma/client";

export async function revokeMembershipPermits(
  tx: Prisma.TransactionClient,
  scope: { organizationId: string; profileId: string; stallId?: string },
) {
  await tx.offlinePermit.updateMany({
    where: { ...scope, status: "ACTIVE" },
    data: { status: "REVOKED", revokedAt: new Date() },
  });
  await tx.clientDevice.updateMany({ where: scope, data: { permitExpiresAt: null } });
}
