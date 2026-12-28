import { describe, expect, it } from "vitest";
import { getOperationsErrorMessage } from "./operations";

describe("staff order localized errors", () => {
  it.each([
    ["DELIVERY_PHONE_INVALID", "請輸入有效的外送聯絡電話（6–30 字元）。"],
    ["DELIVERY_ADDRESS_INVALID", "請輸入外送地址（1–300 字元）。"],
    ["DELIVERY_UNAVAILABLE", "此攤位尚未開啟外送模組。"],
  ])("keeps the specific error code %s", (code, message) => {
    expect(getOperationsErrorMessage("zh-TW", code, "composer.createFailed")).toBe(message);
    expect(getOperationsErrorMessage("en", code, "composer.createFailed")).not.toBe(
      getOperationsErrorMessage("en", null, "composer.createFailed"),
    );
  });
});
