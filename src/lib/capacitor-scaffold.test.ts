import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import config from "../../capacitor.config";
import manifest from "@/app/manifest";

vi.mock("@/lib/app-locale-server", () => ({
  getRequestAppLocale: async () => ({ locale: "zh-TW", hasLocaleCookie: true }),
}));

describe("Capacitor Android scaffold", () => {
  it("keeps the config on placeholders and safe WebView defaults", async () => {
    const manifestResult = await manifest();

    expect(config.appId).toBe("com.example.stallorder.placeholder");
    expect(config.appName).toBe(manifestResult.short_name);
    expect(config.webDir).toBe("public");
    expect(existsSync(join(process.cwd(), config.webDir))).toBe(true);
    expect(config.server).toEqual({
      androidScheme: "https",
      cleartext: false,
    });
    expect(config.server).not.toHaveProperty("url");
    expect(JSON.stringify(config)).not.toMatch(/https?:\/\//i);
  });

  it("defines Capacitor scripts and ignores generated Android artifacts", () => {
    const packageJson = JSON.parse(
      readFileSync(join(process.cwd(), "package.json"), "utf8"),
    ) as { scripts?: Record<string, string> };
    const gitignore = readFileSync(join(process.cwd(), ".gitignore"), "utf8");

    expect(packageJson.scripts?.["cap:add:android"]).toBe("cap add android");
    expect(packageJson.scripts?.["cap:sync"]).toBe("cap sync android");
    expect(packageJson.scripts?.["cap:open:android"]).toBe("cap open android");
    expect(gitignore).toMatch(/^\/android\/$/m);
    expect(gitignore).toMatch(/^\*\.keystore$/m);
    expect(gitignore).toMatch(/^\*\.jks$/m);
  });

  it("documents the route, constraints, activation, removal, and stage-0 gate", () => {
    const documentPath = join(
      process.cwd(),
      "docs",
      "CAPACITOR_ANDROID_SCAFFOLD.md",
    );

    expect(existsSync(documentPath)).toBe(true);
    const document = readFileSync(documentPath, "utf8");

    for (const expected of [
      "stage-0",
      "PWA",
      "TWA",
      "server.url",
      "cleartext",
      "cap add android",
      "14 天",
      "Billing",
      "LINE",
      "Google",
      "Star",
      "FCM",
      "移除",
    ]) {
      expect(document).toContain(expected);
    }
  });
});
