import { expect, test } from "@playwright/test";

const ownerEmail = "owner@stallorder.test";
const password = "StallOrderDemo!2026";

test("手機登入欄位具備正確語意、焦點與無水平溢位", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/login");

  await expect(page.getByRole("heading", { name: "商家登入" })).toBeVisible();
  await expect(page.getByRole("link", { name: "返回首頁", exact: true })).toBeVisible();
  const brandImage = page.getByRole("img", { name: /StallOrder 攤點通形象圖/ });
  await expect(brandImage).toBeVisible();
  await expect(page.getByText("供商家負責人與管理人員使用；顧客 QR 點餐不需登入。", { exact: true })).toBeVisible();
  await expect(page.getByText(/平台管理員請使用/)).toHaveCount(0);

  const email = page.locator('input[name="email"]');
  const passwordInput = page.locator('input[name="password"]');
  const submit = page.locator('button[type="submit"]');
  const googleLogin = page.getByRole("link", { name: "使用 Google 登入", exact: true });
  const passwordLogin = page.getByRole("button", {
    name: "使用電子郵件與密碼登入",
    exact: true,
  });

  await expect(passwordLogin).toBeVisible();
  await passwordLogin.scrollIntoViewIfNeeded();
  const screen = await page.getByTestId("login-screen").boundingBox();
  const loginButton = await passwordLogin.boundingBox();
  expect(loginButton!.y).toBeGreaterThanOrEqual(screen!.y);
  expect(loginButton!.y + loginButton!.height).toBeLessThanOrEqual(screen!.y + screen!.height);
  await expect(email).toBeHidden();
  await expect(passwordInput).toBeHidden();
  if (await googleLogin.isVisible()) {
    expect((await googleLogin.boundingBox())!.y).toBeLessThan((await passwordLogin.boundingBox())!.y);
  }

  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();

  await passwordLogin.click();
  const dialog = page.getByRole("dialog", { name: "使用帳密登入" });
  await expect(dialog).toBeVisible();
  await expect(email).toBeFocused();

  await expect(email).toHaveAttribute("type", "email");
  await expect(email).toHaveAttribute("maxlength", "120");
  await expect(passwordInput).toHaveAttribute("type", "password");
  await expect(passwordInput).toHaveAttribute("maxlength", "128");
  expect((await submit.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(passwordLogin).toBeFocused();
});

test("滿版登入形象圖保留螢幕內操作與響應式可達性", async ({ page }) => {
  for (const route of ["/login", "/staff/login"]) {
    for (const width of [320, 390, 768, 1440]) {
      await test.step(`${route} at ${width}px`, async () => {
        const height = width < 500 ? 844 : 900;
        await page.setViewportSize({ width, height });
        await page.goto(route);
        const image = page.getByRole("img", { name: /StallOrder 攤點通形象圖/ });
        await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
        const passwordLogin = page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true });
        await expect(passwordLogin).toBeEnabled();
        await passwordLogin.scrollIntoViewIfNeeded();

        const screen = (await page.getByTestId("login-screen").boundingBox())!;
        const button = (await passwordLogin.boundingBox())!;
        const background = (await image.boundingBox())!;
        expect(screen.x).toBeGreaterThanOrEqual(0);
        expect(screen.x + screen.width).toBeLessThanOrEqual(width);
        if (width < 1000) {
          if (await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)) {
            expect(screen.y).toBeGreaterThanOrEqual(0);
            expect(screen.y + screen.height).toBeLessThanOrEqual(height);
          }
          expect(await page.getByTestId("login-screen").evaluate(el => {
            const content = el.firstElementChild!;
            return content.scrollHeight <= content.clientHeight;
          })).toBe(true);
          await page.evaluate(() => window.scrollTo(0, 0));
          expect((await page.getByRole("combobox").boundingBox())!.y).toBeLessThan(height / 2);
        } else {
          expect(screen.y).toBeGreaterThanOrEqual(0);
          expect(screen.y + screen.height).toBeLessThanOrEqual(height);
        }
        expect(button.y).toBeGreaterThanOrEqual(screen.y);
        expect(button.y + button.height).toBeLessThanOrEqual(screen.y + screen.height);
        expect(button.height).toBeGreaterThanOrEqual(44);
        expect(background.x).toBeLessThanOrEqual(1);
        expect(background.y).toBeLessThanOrEqual(1);
        expect(background.x + background.width).toBeGreaterThanOrEqual(width - 1);
        expect(background.y + background.height).toBeGreaterThanOrEqual(height - 1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      });
    }
  }
});

for (const route of ["/login", "/staff/login"]) {
  test(`${route} 短視窗由整頁捲動，放大文字後登入控制項仍在畫面內`, async ({ page }) => {
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 320 });
      await page.goto(route);
      const entry = page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true });
      await expect(entry).toBeEnabled();
      await entry.scrollIntoViewIfNeeded();
      await expect(entry).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.addStyleTag({ content: "html { font-size: 200% !important }" });
      const screen = page.getByTestId("login-screen");
      for (const element of [screen, entry, page.getByTestId("theme-toggle")]) {
        const box = (await element.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
      await entry.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - 16));
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await expect(entry).toBeInViewport({ ratio: 1 });
      await entry.press("Enter");
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeInViewport({ ratio: 1 });
      const email = (await dialog.locator('input[name="email"]').boundingBox())!;
      const close = (await dialog.locator('button[type="button"]').boundingBox())!;
      expect(close.x + close.width).toBeLessThanOrEqual(email.x + email.width);
      for (const element of [screen, dialog, page.locator("html")]) {
        expect(await element.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
      }
      const submit = dialog.locator('button[type="submit"]');
      await submit.scrollIntoViewIfNeeded();
      await expect(submit).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Escape");
      await expect(entry).toBeFocused();
    }
  });
}

test("示範 Owner 可登入並建立有效 session", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true }).click();
  await page.getByLabel("電子郵件").fill(ownerEmail);
  await page.getByLabel("密碼").fill(password);

  const loginResponse = page.waitForResponse((response) => (
    response.url().endsWith("/api/auth/login")
    && response.request().method() === "POST"
  ));

  await page.getByRole("button", { name: "登入", exact: true }).click();
  expect((await loginResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\/merchant\/dashboard\?organizationId=/);
  const dashboardLabel = page.locator("#main-content").getByText("營運總覽", { exact: true });
  await expect(dashboardLabel).toBeVisible();
});

test("店員由獨立入口登入並返回店員工作區", async ({ page }) => {
  await page.goto("/staff/login");
  await expect(page.getByRole("heading", { name: "員工登入" })).toBeVisible();
  await expect(page.getByText("供受邀的店員與廚房人員使用。", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true }).click();
  await page.getByLabel("電子郵件").fill("staff@stallorder.test");
  await page.getByLabel("密碼").fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();

  await expect(page).toHaveURL(/\/staff\/aming-chicken/);
});

test("廚房人員由獨立入口登入並返回生產看板", async ({ page }) => {
  await page.goto("/staff/login");
  await page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true }).click();
  await page.getByLabel("電子郵件").fill("kitchen@stallorder.test");
  await page.getByLabel("密碼").fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();

  await expect(page).toHaveURL(/\/kitchen\?stall=aming-chicken/);
});

test("本機平台管理員可登入管理後台", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true }).click();
  await page.getByLabel("電子郵件").fill("platform.admin@stallorder.test");
  await page.getByLabel("密碼").fill(password);
  await page.getByRole("button", { name: "登入", exact: true }).click();

  await expect(page).toHaveURL(/\/admin\/billing$/);
  await expect(page.getByRole("link", { name: "平台管理後台", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "平台管理導覽" })).toBeVisible();
});

test("瀏覽器擴充套件修改 body 屬性時不會阻擋登入", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("hydrated")) {
      hydrationErrors.push(message.text());
    }
  });
  await page.addInitScript(() => {
    const annotateBody = () => {
      if (!document.body) return false;
      document.body.setAttribute("monica-id", "playwright-extension-test");
      document.body.setAttribute("monica-version", "test");
      return true;
    };
    if (!annotateBody()) {
      const observer = new MutationObserver(() => {
        if (annotateBody()) observer.disconnect();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  });

  await page.goto("/login");
  await page.getByRole("button", { name: "使用電子郵件與密碼登入", exact: true }).click();
  await page.locator('input[name="email"]').fill(ownerEmail);
  await page.locator('input[name="password"]').fill(password);
  const loginResponse = page.waitForResponse((response) => (
    response.url().endsWith("/api/auth/login")
    && response.request().method() === "POST"
  ));
  await page.locator('button[type="submit"]').click();

  expect((await loginResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\/merchant\/dashboard\?organizationId=/);
  await expect(page.locator("[data-nextjs-dialog]")).toHaveCount(0);
  expect(hydrationErrors).toEqual([]);
});
