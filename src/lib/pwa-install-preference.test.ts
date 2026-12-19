import { describe, expect, it } from "vitest";
import {
  dismissPwaInstallPrompt,
  isPwaInstallPromptDismissed,
  PWA_INSTALL_DISMISSAL_KEY,
  resolvePwaInstallPromptMode,
} from "@/lib/pwa-install-preference";

const NOW = Date.UTC(2026, 11, 19, 1, 30);
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("PWA install prompt preference", () => {
  it("suppresses a dismissed prompt for seven days and then allows it again", () => {
    const storage = memoryStorage();
    dismissPwaInstallPrompt(storage, NOW);
    expect(storage.getItem(PWA_INSTALL_DISMISSAL_KEY)).toBe(new Date(NOW + WEEK_MS).toISOString());
    expect(isPwaInstallPromptDismissed(storage, NOW + WEEK_MS - 1)).toBe(true);
    expect(isPwaInstallPromptDismissed(storage, NOW + WEEK_MS)).toBe(false);
  });

  it("fails open to the current session when stored state is invalid or unavailable", () => {
    const storage = memoryStorage();
    storage.setItem(PWA_INSTALL_DISMISSAL_KEY, "not-a-date");
    expect(isPwaInstallPromptDismissed(storage, NOW)).toBe(false);
    const unavailable = {
      getItem: () => { throw new Error("storage unavailable"); },
      setItem: () => { throw new Error("storage unavailable"); },
    };
    expect(isPwaInstallPromptDismissed(unavailable, NOW)).toBe(false);
    expect(() => dismissPwaInstallPrompt(unavailable, NOW)).not.toThrow();
  });
});

describe("PWA install prompt mode", () => {
  it("prefers the captured native prompt on supporting browsers", () => {
    expect(resolvePwaInstallPromptMode({
      installAvailable: true, userAgent: "Desktop Chrome", maxTouchPoints: 0, standalone: false,
    })).toBe("native");
  });

  it("offers manual Add to Home Screen guidance on iOS and iPadOS", () => {
    for (const environment of [
      { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", maxTouchPoints: 5 },
      { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", maxTouchPoints: 5 },
    ]) {
      expect(resolvePwaInstallPromptMode({
        installAvailable: false, standalone: false, ...environment,
      })).toBe("ios");
    }
  });

  it("does not prompt installed apps or browsers without an install path", () => {
    expect(resolvePwaInstallPromptMode({
      installAvailable: true, userAgent: "iPhone", maxTouchPoints: 5, standalone: true,
    })).toBeNull();
    expect(resolvePwaInstallPromptMode({
      installAvailable: false, userAgent: "Desktop Firefox", maxTouchPoints: 0, standalone: false,
    })).toBeNull();
  });
});
