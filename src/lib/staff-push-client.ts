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
  const existing = await registration.pushManager.getSubscription();
  // Re-enrol after login/stall changes; never reassign somebody else's queued delivery.
  await command({ operation: "UNSUBSCRIBE" });
  if (existing) await existing.unsubscribe();
  const applicationServerKey = Uint8Array.from(
    atob(publicKey.replaceAll("-", "+").replaceAll("_", "/")),
    (character) => character.charCodeAt(0),
  );
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });
  try {
    await command({ operation: "SUBSCRIBE", subscription: subscription.toJSON() });
  } catch (error) {
    await subscription.unsubscribe();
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
