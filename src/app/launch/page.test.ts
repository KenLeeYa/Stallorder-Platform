import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn(),
  getPagePrincipal: vi.fn(),
  getWorkspaceAccess: vi.fn(),
  getDefaultWorkspacePath: vi.fn(),
  getPendingMerchantSetupPath: vi.fn(),
  getRequestAppLocale: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth", () => ({ getPagePrincipal: mocks.getPagePrincipal }));
vi.mock("@/lib/workspace", () => ({
  getWorkspaceAccess: mocks.getWorkspaceAccess,
  getDefaultWorkspacePath: mocks.getDefaultWorkspacePath,
}));
vi.mock("@/server/merchant-applications/merchant-setup-service", () => ({
  getPendingMerchantSetupPath: mocks.getPendingMerchantSetupPath,
}));
vi.mock("@/lib/app-locale-server", () => ({
  getRequestAppLocale: mocks.getRequestAppLocale,
}));
vi.mock("@/app/launch/customer-launch", () => ({
  CustomerLaunch: ({ locale }: { locale: string }) => createElement(
    "main",
    { "data-testid": "customer-launch", "data-locale": locale },
    "顧客點餐入口",
  ),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redirect.mockImplementation((destination: string) => {
    throw new Error(`REDIRECT:${destination}`);
  });
  mocks.getPagePrincipal.mockResolvedValue({
    user: { id: "profile-1", platformRole: null },
  });
  mocks.getWorkspaceAccess.mockResolvedValue([{ id: "organization-1" }]);
  mocks.getDefaultWorkspacePath.mockReturnValue("/staff/demo-stall");
  mocks.getPendingMerchantSetupPath.mockResolvedValue(null);
  mocks.getRequestAppLocale.mockResolvedValue({ locale: "zh-TW", hasLocaleCookie: false });
});

describe("PWA launch routing", () => {
  it("shows the guest customer entry instead of a login wall", async () => {
    mocks.getPagePrincipal.mockResolvedValue(null);
    const { default: LaunchPage } = await import("./page");

    const result = await LaunchPage();
    expect(renderToStaticMarkup(result)).toContain('data-testid="customer-launch"');
    expect(renderToStaticMarkup(result)).toContain('data-locale="zh-TW"');
    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.getWorkspaceAccess).not.toHaveBeenCalled();
  });

  it("sends a platform administrator to the existing admin destination", async () => {
    mocks.getPagePrincipal.mockResolvedValue({
      user: { id: "profile-1", platformRole: "PLATFORM_ADMIN" },
    });
    const { default: LaunchPage } = await import("./page");

    await expect(LaunchPage()).rejects.toThrow("REDIRECT:/admin/billing");
    expect(mocks.getWorkspaceAccess).not.toHaveBeenCalled();
  });

  it("keeps an unfinished merchant in the existing setup flow", async () => {
    mocks.getPendingMerchantSetupPath.mockResolvedValue("/merchant/setup/demo-stall");
    const { default: LaunchPage } = await import("./page");

    await expect(LaunchPage()).rejects.toThrow("REDIRECT:/merchant/setup/demo-stall");
  });

  it("uses the existing role-aware workspace destination", async () => {
    const { default: LaunchPage } = await import("./page");

    await expect(LaunchPage()).rejects.toThrow("REDIRECT:/staff/demo-stall");
    expect(mocks.getDefaultWorkspacePath).toHaveBeenCalledWith([{ id: "organization-1" }]);
  });
});
