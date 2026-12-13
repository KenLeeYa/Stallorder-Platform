import "server-only";

import { createHmac } from "node:crypto";
import { createPerformanceTiming, finalizePerformanceResponse } from "@/lib/performance-timing";

const maxWindowMs = 48 * 60 * 60 * 1_000;
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function pilotScopeUntil(
  stall: string, canUse: boolean, env: Record<string, string | undefined> = process.env, now = Date.now(),
) {
  if (env.PRINT_TIMING_PILOT !== "true" || !canUse || !stall || stall !== env.PRINT_TIMING_PILOT_STALL) return;
  const deadline = Date.parse(env.PRINT_TIMING_PILOT_UNTIL ?? "");
  if (deadline > now && deadline - now <= maxWindowMs) return deadline;
}

export function claimPilot(
  request: Request, stall: string, canUse: boolean, startedAt: number | undefined,
  env: Record<string, string | undefined> = process.env,
) {
  const nonce = request.headers.get("x-print-timing-nonce");
  if (startedAt === undefined || !nonce || !uuidV4.test(nonce) || !pilotScopeUntil(stall, canUse, env)) return;
  // Keep the existing app logger/audit unchanged. No trace, ID or measured time goes to a new log.
  const authEnd = performance.now();
  const timing = createPerformanceTiming({
    route: "print-timing-pilot", requestId: "", logger: () => {},
  });
  timing.add("authMs", authEnd - startedAt);
  const segments: string[] = [];
  let jobHeader: string | undefined;

  return {
    job(job: { orderId: string | null; copies: number; attemptCount: number; reprintOfId: string | null }) {
      const tag = job.orderId ? createHmac("sha256", nonce).update(job.orderId).digest("hex") : "-";
      jobHeader = [tag, job.copies, job.attemptCount + 1, job.reprintOfId ? 1 : 0].join(",");
    },
    since(name: "txn" | "txn_body" | "payload" | "audit" | "feature", start: number) {
      segments.push(`print_${name};dur=${(performance.now() - start).toFixed(1)}`);
    },
    finish<T extends Response>(response: T) {
      if (!pilotScopeUntil(stall, canUse, env)) return response;
      const apiVersion = env.VERCEL_GIT_COMMIT_SHA ?? "web";
      const result = finalizePerformanceResponse(response, timing);
      const auth = result.headers.get("server-timing")?.split(", ").find((part) => part.startsWith("auth;"));
      result.headers.set("server-timing", [
        `print_total;dur=${(performance.now() - startedAt).toFixed(1)}`,
        ...(auth ? [`print_${auth}`] : []), ...segments,
      ].join(", "));
      if (/^[\da-f]{7,40}$|^web$/i.test(apiVersion)) result.headers.set("x-print-timing-version", apiVersion);
      if (jobHeader && response.ok) result.headers.set("x-print-timing-job", jobHeader);
      return result;
    },
  };
}
