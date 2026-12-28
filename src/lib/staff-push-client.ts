const updateMessage = "通知服務尚未更新。請先完成畫面上的系統更新；若沒有更新提示，關閉此網站的所有分頁後重新開啟，再測試鎖屏通知。";

type StaffPushSubscriptionCommand =
  | { operation: "UNSUBSCRIBE" }
  | { operation: "SUBSCRIBE"; subscription: PushSubscriptionJSON };
type StaffPushCommand = (command: StaffPushSubscriptionCommand) => Promise<unknown>;

export async function requestStaffPushPermission(
  notification: Pick<typeof Notification, "requestPermission"> = Notification,
) {
  const permission = await notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("通知權限未開放，請至裝置設定允許 StallOrder 通知。");
  }
}

export async function replaceStaffPushSubscription(
  registration: ServiceWorkerRegistration,
  publicKey: string,
  command: StaffPushCommand,
) {
  // Validate the canonical P-256 public key before disabling either existing subscription.
  // PushManager would otherwise reject the key only after the current registration was removed.
  if (!/^[A-Za-z0-9_-]+$/.test(publicKey)) throw new Error("推播公開金鑰格式不正確。");
  const applicationServerKey = Uint8Array.from(
    atob(publicKey.replaceAll("-", "+").replaceAll("_", "/")),
    (character) => character.charCodeAt(0),
  );
  if (applicationServerKey.length !== 65 || applicationServerKey[0] !== 4) {
    throw new Error("推播公開金鑰格式不正確。");
  }
  await crypto.subtle.importKey(
    "raw", applicationServerKey, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"],
  );
  const existing = await registration.pushManager.getSubscription();
  // Re-enrol after login/stall changes; never reassign somebody else's queued delivery.
  await command({ operation: "UNSUBSCRIBE" });
  if (existing) await existing.unsubscribe();
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });
  try {
    await command({ operation: "SUBSCRIBE", subscription: subscription.toJSON() });
  } catch (error) {
    // Rollback is best-effort; preserve the actionable server enrollment failure.
    await subscription.unsubscribe().catch(() => false);
    throw error;
  }
}

export async function disableStaffPushSubscription(
  registration: ServiceWorkerRegistration | undefined,
  command: StaffPushCommand,
) {
  await command({ operation: "UNSUBSCRIBE" });
  const subscription = await registration?.pushManager.getSubscription();
  if (subscription) await subscription.unsubscribe();
}

// Check the active worker, not the downloaded/waiting version. Never bypass offline update safety.
export async function verifyStaffPushWorker(registration: ServiceWorkerRegistration) {
  if (!registration.active) throw new Error(updateMessage);
  const active = registration.active;
  await new Promise<void>((resolve, reject) => {
    const channel = new MessageChannel();
    const close = () => { channel.port1.close(); channel.port2.close(); };
    const timer = setTimeout(() => { close(); reject(new Error(updateMessage)); }, 3000);
    channel.port1.onmessage = event => {
      clearTimeout(timer); close();
      if (event.data?.supported === true && event.data.silent === false) resolve();
      else reject(new Error(updateMessage));
    };
    try { active.postMessage({ type: "STAFF_PUSH_CAPABILITY" }, [channel.port2]); }
    catch (error) { clearTimeout(timer); close(); reject(error); }
  });
}
