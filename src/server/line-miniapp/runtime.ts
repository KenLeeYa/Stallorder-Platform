import "server-only";

export function miniDemoEnabled() {
  return process.env.LINE_MINIAPP_ENABLED === "true" &&
    process.env.NODE_ENV !== "production" && process.env.VERCEL_ENV !== "production";
}
