import { logEvent } from "@/lib/audit";
import { authorizeApiRequest, canContinueStaffStream } from "@/lib/authorization";
import { prisma } from "@/lib/prisma";
import { acquireStaffSseLease } from "@/server/realtime/sse-admission";

const encoder = new TextEncoder();
const pollIntervalMs = 1_000;
const heartbeatIntervalMs = 15_000;
const streamLifetimeMs = 50_000;

async function getLatestOrderEventId(stallId: string) {
  const event = await prisma.orderEvent.findFirst({
    where: { stallId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true },
  });
  return event?.id ?? null;
}

export async function openStaffOrderStream(
  request: Request,
  stallSlug: string,
  streamKind: "orders" | "kitchen",
) {
  const permission = streamKind === "orders" ? "VIEW_ORDERS" : "VIEW_KDS";
  const authorization = await authorizeApiRequest(request, stallSlug, permission);
  if (!authorization.ok) return authorization.response;
  const lease = await acquireStaffSseLease({
    profileId: authorization.principal.user.id,
    stallId: authorization.stall.id,
    streamKind,
  });
  if (!lease.allowed) {
    return Response.json(
      { error: "即時連線數量過多，請稍後再試。" },
      { status: 429, headers: { "retry-after": String(lease.retryAfterSeconds), "x-request-id": authorization.requestId } },
    );
  }

  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let checkedAt = Date.now();
      let latestEventId: string | null | undefined;
      let pollTimer: ReturnType<typeof setTimeout> | undefined;

      const send = (value: string) => {
        if (!closed) controller.enqueue(encoder.encode(value));
      };

      const close = () => {
        if (closed) return;
        closed = true;
        request.signal.removeEventListener("abort", close);
        if (pollTimer) clearTimeout(pollTimer);
        clearInterval(heartbeatTimer);
        clearTimeout(lifetimeTimer);
        void lease.release().catch(() => undefined);
        try {
          controller.close();
        } catch {
          // The client may already have closed the stream.
        }
      };

      const poll = async () => {
        try {
          const currentEventId = await getLatestOrderEventId(authorization.stall.id);
          if (closed) return;
          const changed = latestEventId !== undefined && currentEventId !== latestEventId;
          if (changed || Date.now() - checkedAt >= heartbeatIntervalMs) {
            if (!await canContinueStaffStream(
              request, stallSlug, authorization.stall.id, authorization.principal.user.id, permission,
            )) return close();
            checkedAt = Date.now();
          }
          if (latestEventId === undefined) {
            latestEventId = currentEventId;
            send("event: ready\ndata: {}\n\n");
          } else if (changed) {
            latestEventId = currentEventId;
            send(`event: ${streamKind}\ndata: {}\n\n`);
          }
        } catch (error) {
          logEvent("error", streamKind === "orders" ? "ORDER_STREAM_POLL_FAILED" : "KDS_STREAM_POLL_FAILED", {
            requestId: authorization.requestId,
            stallId: authorization.stall.id,
            errorType: error instanceof Error ? error.name : "UnknownError",
          });
          close();
          return;
        }

        if (!closed) pollTimer = setTimeout(() => void poll(), pollIntervalMs);
      };

      const heartbeatTimer = setInterval(() => send(": heartbeat\n\n"), heartbeatIntervalMs);
      const lifetimeTimer = setTimeout(close, streamLifetimeMs);
      cleanup = close;
      if (request.signal.aborted) return close();
      request.signal.addEventListener("abort", close, { once: true });
      send("retry: 3000\n\n");
      void poll();
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "cache-control": "no-cache, no-store, no-transform",
      "content-type": "text/event-stream; charset=utf-8",
      "x-accel-buffering": "no",
      "x-content-type-options": "nosniff",
      "x-request-id": authorization.requestId,
    },
  });
}
