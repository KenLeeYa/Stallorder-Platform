export const PWA_INSTALL_DISMISSAL_KEY = "stallorder:pwa:install-dismissed-until:v1";
const PWA_INSTALL_DISMISSAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

type PreferenceStorage = Pick<Storage, "getItem" | "setItem">;

export function isPwaInstallPromptDismissed(storage: PreferenceStorage, now = Date.now()) {
  try {
    const value = storage.getItem(PWA_INSTALL_DISMISSAL_KEY);
    if (!value) return false;
    const dismissedUntil = Date.parse(value);
    return Number.isFinite(dismissedUntil) && dismissedUntil > now;
  } catch {
    return false;
  }
}

export function dismissPwaInstallPrompt(storage: PreferenceStorage, now = Date.now()) {
  try {
    storage.setItem(
      PWA_INSTALL_DISMISSAL_KEY,
      new Date(now + PWA_INSTALL_DISMISSAL_DURATION_MS).toISOString(),
    );
  } catch {
    return undefined;
  }
}

export function resolvePwaInstallPromptMode({
  installAvailable,
  userAgent,
  maxTouchPoints,
  standalone,
}: {
  installAvailable: boolean;
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
}) {
  if (standalone) return null;
  if (installAvailable) return "native" as const;
  const iosDevice = /iPad|iPhone|iPod/i.test(userAgent)
    || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  return iosDevice ? "ios" as const : null;
}
