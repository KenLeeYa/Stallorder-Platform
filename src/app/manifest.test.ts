import { describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import manifest from "@/app/manifest";

vi.mock("@/lib/app-locale-server", () => ({
  getRequestAppLocale: async () => ({ locale: "vi", hasLocaleCookie: true }),
}));

describe("PWA manifest launch contract", () => {
  it("opens the session-aware launch route with request-localized metadata", async () => {
    const result = await manifest();

    expect(result.name).toBe("StallOrder");
    expect(result.short_name).toBe("StallOrder");
    expect(result.start_url).toBe("/launch");
    expect(result.display).toBe("standalone");
    expect(result.theme_color).toBe("#0f766e");
    expect(result.background_color).toBe("#fafaf9");
    expect(result.categories).toEqual(["business", "food"]);
    expect(result.lang).toBe("vi");
    expect(result.description).toContain("Đặt món QR");
    expect(result.icons).toEqual([
      {
        src: "/icons/stallorder-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/stallorder-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ]);
    for (const icon of result.icons ?? []) {
      expect(existsSync(join(process.cwd(), "public", icon.src))).toBe(true);
    }
  });
});
