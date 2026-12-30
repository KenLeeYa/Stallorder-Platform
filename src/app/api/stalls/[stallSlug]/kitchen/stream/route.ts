import { openStaffOrderStream } from "@/server/realtime/staff-order-stream";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

type RouteContext = { params: Promise<{ stallSlug: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { stallSlug } = await context.params;
  return openStaffOrderStream(request, stallSlug, "kitchen");
}
