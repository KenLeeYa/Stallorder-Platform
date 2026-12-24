import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import MiniAppPage from "./page";
import MiniStorePage from "./store/[identifier]/page";
import MiniLayout from "./layout";

afterEach(() => vi.unstubAllEnvs());

it("returns not found before rendering disabled Mini pages", () => {
  vi.stubEnv("LINE_MINIAPP_ENABLED", "false");
  expect(() => MiniLayout({ children: null })).toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});

it("links only the demo menu and rejects other stores", async () => {
  vi.stubEnv("LINE_MINIAPP_ENABLED", "true");
  vi.stubEnv("VERCEL_ENV", "development");
  expect(renderToStaticMarkup(MiniAppPage())).toContain("/mini/store/demo?view=menu");
  const store = (identifier: string) => MiniStorePage({ params: Promise.resolve({ identifier }) });
  expect(renderToStaticMarkup(await store("demo"))).toContain("NT$");
  await expect(store("another")).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});
