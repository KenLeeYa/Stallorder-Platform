import { demoRead } from "@/server/line-miniapp/http";
export { unavailable as POST } from "@/server/line-miniapp/http";

export function GET() {
  return demoRead({ orders: [], hasMore: false });
}
