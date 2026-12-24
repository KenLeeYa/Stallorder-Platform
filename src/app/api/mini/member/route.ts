import { demoRead } from "@/server/line-miniapp/http";
export { unavailable as POST, unavailable as PATCH } from "@/server/line-miniapp/http";

export function GET() {
  return demoRead({
    member: null, termsVersion: null, friendship: "UNKNOWN", addFriendUrl: null,
  });
}
