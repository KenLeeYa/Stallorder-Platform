import "server-only";
import { miniDemoEnabled } from "./runtime";

const headers = { "Cache-Control": "private, no-store" };

export function unavailable() {
  return miniDemoEnabled()
    ? Response.json({ error: "示範模式未開放此功能。" }, { status: 501, headers })
    : Response.json({ error: "Not Found" }, { status: 404, headers });
}

export function demoRead(data: unknown) {
  return miniDemoEnabled() ? Response.json(data, { headers }) : unavailable();
}
