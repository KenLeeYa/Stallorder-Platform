import { describe, expect, it, vi } from "vitest";
import {
  disableStaffPushSubscription,
  replaceStaffPushSubscription,
  requestStaffPushPermission,
} from "./staff-push-client";

const publicKey = Buffer.alloc(65, 7).toString("base64url");
const subscriptionJson = {
  endpoint: "https://fcm.googleapis.com/fcm/send/unit-test",
  expirationTime: null,
  keys: { p256dh: "public-key", auth: "auth-secret" },
};

function fixture() {
  const existingUnsubscribe = vi.fn().mockResolvedValue(true);
  const nextUnsubscribe = vi.fn().mockResolvedValue(true);
  const subscribe = vi.fn().mockResolvedValue({
    toJSON: () => subscriptionJson,
    unsubscribe: nextUnsubscribe,
  });
  const registration = {
    pushManager: {
      getSubscription: vi.fn().mockResolvedValue({ unsubscribe: existingUnsubscribe }),
      subscribe,
    },
  } as unknown as ServiceWorkerRegistration;
  const command = vi.fn().mockResolvedValue({});
  return { registration, command, subscribe, existingUnsubscribe, nextUnsubscribe };
}

describe("staff push browser subscription lifecycle", () => {
  it("requires an explicit granted Notification permission", async () => {
    await expect(requestStaffPushPermission({
      requestPermission: vi.fn().mockResolvedValue("granted"),
    })).resolves.toBeUndefined();
    await expect(requestStaffPushPermission({
      requestPermission: vi.fn().mockResolvedValue("denied"),
    })).rejects.toThrow("通知權限未開放");
  });

  it("replaces the old browser and server subscriptions with the same VAPID key", async () => {
    const f = fixture();
    await replaceStaffPushSubscription(f.registration, publicKey, f.command);
    expect(f.command.mock.calls.map(([value]) => value)).toEqual([
      { operation: "UNSUBSCRIBE" },
      { operation: "SUBSCRIBE", subscription: subscriptionJson },
    ]);
    expect(f.existingUnsubscribe).toHaveBeenCalledOnce();
    expect(f.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: expect.any(Uint8Array),
    });
    expect(f.nextUnsubscribe).not.toHaveBeenCalled();
  });

  it("rolls back the new browser subscription when server enrollment fails", async () => {
    const f = fixture();
    f.command.mockImplementation(async (value: { operation: string }) => {
      if (value.operation === "SUBSCRIBE") throw new Error("SERVER_REJECTED");
      return {};
    });
    await expect(replaceStaffPushSubscription(
      f.registration,
      publicKey,
      f.command,
    )).rejects.toThrow("SERVER_REJECTED");
    expect(f.nextUnsubscribe).toHaveBeenCalledOnce();
  });

  it("disables server delivery before removing the browser subscription", async () => {
    const f = fixture();
    await disableStaffPushSubscription(f.registration, f.command);
    expect(f.command).toHaveBeenCalledWith({ operation: "UNSUBSCRIBE" });
    expect(f.existingUnsubscribe).toHaveBeenCalledOnce();
    expect(f.subscribe).not.toHaveBeenCalled();
  });
});
