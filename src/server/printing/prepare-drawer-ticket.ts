import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { printJobTicketSelect, resolvePrintJobTicketPayload } from "./print-job-ticket";

// Post-commit optimization only. The claim remains authoritative and the
// immutable payload writer resolves races with an agent that arrives first.
export async function prepareDrawerTicket(stall: { organizationId: string; id: string }, jobId: string) {
  try {
    const job = await prisma.printJob.findFirst({
      where: {
        id: jobId, organizationId: stall.organizationId, stallId: stall.id,
        status: "PENDING", attemptCount: 0, payload: { equals: Prisma.DbNull },
        order: { paymentStatus: "PAID" }, amendmentId: null, offlinePrintJobId: null,
      },
      select: printJobTicketSelect,
    });
    if (job) await resolvePrintJobTicketPayload(job);
  } catch {
    // A failed warm-up must not mark a pending job failed. Claim builds on demand.
  }
}
