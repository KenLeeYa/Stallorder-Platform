import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getClientIp,
  hashToken,
  isLocalQaQuickLoginAllowed,
  isLocalQaLoginRateLimitDisabled,
  isTrustedOrigin,
  resolveAppOrigin,
  safeEqual,
  sanitizeRedirectPath,
} from "./security";

const originalTrustedIpHeader = process.env.TRUSTED_CLIENT_IP_HEADER;
const originalAppBaseUrl = process.env.APP_BASE_URL;
const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
const originalTrustedAppOrigins = process.env.TRUSTED_APP_ORIGINS;
const originalVercelProjectProductionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const originalVercelUrl = process.env.VERCEL_URL;

afterEach(() => {
  vi.unstubAllEnvs();
  if (originalTrustedIpHeader === undefined) delete process.env.TRUSTED_CLIENT_IP_HEADER;
  else process.env.TRUSTED_CLIENT_IP_HEADER = originalTrustedIpHeader;
  if (originalAppBaseUrl === undefined) delete process.env.APP_BASE_URL;
  else process.env.APP_BASE_URL = originalAppBaseUrl;
  if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
  if (originalTrustedAppOrigins === undefined) delete process.env.TRUSTED_APP_ORIGINS;
  else process.env.TRUSTED_APP_ORIGINS = originalTrustedAppOrigins;
  if (originalVercelProjectProductionUrl === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  else process.env.VERCEL_PROJECT_PRODUCTION_URL = originalVercelProjectProductionUrl;
  if (originalVercelUrl === undefined) delete process.env.VERCEL_URL;
  else process.env.VERCEL_URL = originalVercelUrl;
});

describe("安全工具", () => {
  it("使用固定長度雜湊保存 Token", () => {
    expect(hashToken("session-token")).toHaveLength(64);
    expect(hashToken("session-token")).not.toBe("session-token");
  });

  it("以常數時間比較同長度字串", () => {
    expect(safeEqual("same", "same")).toBe(true);
    expect(safeEqual("same", "diff")).toBe(false);
    expect(safeEqual("short", "longer")).toBe(false);
  });

  it("拒絕外部重新導向", () => {
    expect(sanitizeRedirectPath("/staff/demo")).toBe("/staff/demo");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/safe\\evil")).toBe("/");
    expect(sanitizeRedirectPath("/%5cevil.example")).toBe("/");
    expect(sanitizeRedirectPath("/%2f%2fevil.example")).toBe("/");
    expect(sanitizeRedirectPath("/safe%0d%0aheader")).toBe("/");
  });

  it("只接受同源寫入請求", () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    const trusted = new Request("http://localhost:3000/api/test", {
      headers: { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" },
    });
    const untrusted = new Request("http://localhost:3000/api/test", {
      headers: { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    });
    expect(isTrustedOrigin(trusted)).toBe(true);
    expect(isTrustedOrigin(untrusted)).toBe(false);
  });

  it("開發環境可明確加入同網段測試 Origin", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("LOCAL_DEV_ALLOWED_ORIGINS", "http://192.168.1.102:3000");
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

    const trusted = new Request("http://192.168.1.102:3000/api/test", {
      headers: { origin: "http://192.168.1.102:3000", "sec-fetch-site": "same-origin" },
    });

    expect(isTrustedOrigin(trusted)).toBe(true);
  });

  it("正式環境忽略本機測試 Origin", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("LOCAL_DEV_ALLOWED_ORIGINS", "http://192.168.1.102:3000");
    process.env.NEXT_PUBLIC_APP_URL = "https://app.qidaigo.com";

    const untrusted = new Request("https://app.qidaigo.com/api/test", {
      headers: { origin: "http://192.168.1.102:3000", "sec-fetch-site": "same-origin" },
    });

    expect(isTrustedOrigin(untrusted)).toBe(false);
  });

  it("正式模式使用伺服器端 APP_BASE_URL 驗證同源請求", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_BASE_URL", "http://127.0.0.1:3000");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://127.0.0.1:3010");

    const trusted = new Request("http://127.0.0.1:3000/api/test", {
      headers: { origin: "http://127.0.0.1:3000", "sec-fetch-site": "same-origin" },
    });
    const untrusted = new Request("http://127.0.0.1:3000/api/test", {
      headers: { origin: "https://evil.example", "sec-fetch-site": "same-origin" },
    });

    expect(isTrustedOrigin(trusted)).toBe(true);
    expect(isTrustedOrigin(untrusted)).toBe(false);
  });

  it("允許暫時設定多個受信任正式 Origin，但仍拒絕非 allowlist 來源", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.qidaigo.com";
    process.env.TRUSTED_APP_ORIGINS = "https://stallorder-platform.vercel.app";

    const primary = new Request("https://stallorder-platform.vercel.app/api/test", {
      headers: { origin: "https://app.qidaigo.com", "sec-fetch-site": "same-origin" },
    });
    const temporaryAlias = new Request("https://stallorder-platform.vercel.app/api/test", {
      headers: { origin: "https://stallorder-platform.vercel.app", "sec-fetch-site": "same-origin" },
    });
    const untrusted = new Request("https://stallorder-platform.vercel.app/api/test", {
      headers: { origin: "https://evil.example", "sec-fetch-site": "same-origin" },
    });

    expect(isTrustedOrigin(primary)).toBe(true);
    expect(isTrustedOrigin(temporaryAlias)).toBe(true);
    expect(isTrustedOrigin(untrusted)).toBe(false);
  });

  it("允許 Vercel runtime 提供的 production 與 deployment origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.qidaigo.com";
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "stallorder-platform.vercel.app";
    process.env.VERCEL_URL = "stallorder-platform-aevukq9eb-ada76145-8663s-projects.vercel.app";

    const productionAlias = new Request("https://stallorder-platform.vercel.app/api/test", {
      headers: { origin: "https://stallorder-platform.vercel.app", "sec-fetch-site": "same-origin" },
    });
    const deploymentUrl = new Request("https://stallorder-platform-aevukq9eb-ada76145-8663s-projects.vercel.app/api/test", {
      headers: { origin: "https://stallorder-platform-aevukq9eb-ada76145-8663s-projects.vercel.app", "sec-fetch-site": "same-origin" },
    });

    expect(isTrustedOrigin(productionAlias)).toBe(true);
    expect(isTrustedOrigin(deploymentUrl)).toBe(true);
  });

  it("Preview OAuth 使用目前 Vercel deployment origin", () => {
    expect(resolveAppOrigin(new URL("https://request.example/auth/google"), {
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3000",
      VERCEL_ENV: "preview",
      VERCEL_URL: "stallorder-platform-preview.vercel.app",
    })).toBe("https://stallorder-platform-preview.vercel.app");
  });

  it("只有明確受 Access 保護的 Staging Preview 使用固定入口", () => {
    const environment = { VERCEL_ENV: "preview", VERCEL_URL: "staging-build.vercel.app",
      NEXT_PUBLIC_APP_URL: "https://staging.qidaigo.com", APP_BASE_URL: "https://staging.qidaigo.com",
      DR_ACCESS_ENFORCEMENT_ENABLED: "true", DR_ACCESS_HOSTNAME: "staging.qidaigo.com" };
    expect(resolveAppOrigin(new URL("https://request.example/login"), environment)).toBe("https://staging.qidaigo.com");
    for (const changed of [{ DR_ACCESS_ENFORCEMENT_ENABLED: "false" }, { DR_ACCESS_HOSTNAME: "other.example" },
      { APP_BASE_URL: "https://app.qidaigo.com" }]) {
      expect(resolveAppOrigin(new URL("https://request.example/login"), { ...environment, ...changed }))
        .toBe("https://staging-build.vercel.app");
    }
  });

  it("Production OAuth 保留固定的正式 app origin", () => {
    expect(resolveAppOrigin(new URL("https://request.example/auth/google"), {
      NEXT_PUBLIC_APP_URL: "https://app.qidaigo.com",
      VERCEL_ENV: "production",
      VERCEL_URL: "stallorder-platform.vercel.app",
    })).toBe("https://app.qidaigo.com");
  });

  it("只信任明確設定且格式正確的代理 IP 標頭", () => {
    process.env.TRUSTED_CLIENT_IP_HEADER = "cf-connecting-ip";
    expect(getClientIp(new Request("http://localhost", {
      headers: { "cf-connecting-ip": "203.0.113.8", "x-forwarded-for": "198.51.100.2" },
    }))).toBe("203.0.113.8");
    expect(getClientIp(new Request("http://localhost", {
      headers: { "cf-connecting-ip": "203.0.113.8, 198.51.100.2" },
    }))).toBe("unknown");

    process.env.TRUSTED_CLIENT_IP_HEADER = "x-forwarded-for";
    expect(getClientIp(new Request("http://localhost", {
      headers: { "x-forwarded-for": "198.51.100.2" },
    }))).toBe("198.51.100.2");
    expect(getClientIp(new Request("http://localhost", {
      headers: { "x-forwarded-for": "198.51.100.2, 203.0.113.8" },
    }))).toBe("unknown");

    delete process.env.TRUSTED_CLIENT_IP_HEADER;
    expect(getClientIp(new Request("http://localhost", {
      headers: { "x-forwarded-for": "198.51.100.2" },
    }))).toBe("unknown");
  });
});

describe("本機 QA 登入限制", () => {
  it.each([
    ["正式網站與遠端資料庫", "https://app.qidaigo.com", "db.example", undefined],
    ["正式網站與本機資料庫", "https://app.qidaigo.com", "127.0.0.1", undefined],
    ["Vercel Production 與本機位址", "http://127.0.0.1:3010", "127.0.0.1", "production"],
  ] as const)("%s 即使啟用 QA 旗標也保留登入限流", (_, appUrl, databaseHost, vercelEnv) => {
    expect(isLocalQaLoginRateLimitDisabled({
      VERCEL_ENV: vercelEnv,
      LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT: "true",
      NEXT_PUBLIC_APP_URL: appUrl,
      DATABASE_URL: `postgresql://${databaseHost}/qa`,
    })).toBe(false);
  });

  it("必須明確啟用且網站與資料庫皆為本機位址", () => {
    expect(isLocalQaLoginRateLimitDisabled({
      NODE_ENV: "production",
      VERCEL_ENV: "preview",
      LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT: "true",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3010",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    })).toBe(true);

    expect(isLocalQaLoginRateLimitDisabled({
      LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT: "true",
      NEXT_PUBLIC_APP_URL: "http://192.168.1.102:3011",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    })).toBe(true);

    expect(isLocalQaLoginRateLimitDisabled({
      LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT: "false",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3010",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    })).toBe(false);

    expect(isLocalQaLoginRateLimitDisabled({
      LOCAL_QA_DISABLE_LOGIN_RATE_LIMIT: "true",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3010",
      DATABASE_URL: "postgresql://postgres:postgres@db.example/postgres",
    })).toBe(false);
  });

  it("快速登入只允許開發模式、本機資料庫與固定測試帳號", () => {
    const localRequest = new Request("http://127.0.0.1:3012/api/auth/login", {
      headers: { origin: "http://127.0.0.1:3012", "sec-fetch-site": "same-origin" },
    });
    const localEnvironment = {
      NODE_ENV: "development",
      LOCAL_QA_QUICK_LOGIN_ENABLED: "true",
      NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3012",
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    };

    for (const email of [
      "owner@stallorder.test",
      "staff@stallorder.test",
      "kitchen@stallorder.test",
      "platform.admin@stallorder.test",
    ]) {
      expect(isLocalQaQuickLoginAllowed(localRequest, email, localEnvironment)).toBe(true);
    }
    expect(isLocalQaQuickLoginAllowed(localRequest, "customer@example.test", localEnvironment)).toBe(false);
    expect(isLocalQaQuickLoginAllowed(localRequest, "owner@stallorder.test", {
      ...localEnvironment,
      NODE_ENV: "production",
    })).toBe(false);
    expect(isLocalQaQuickLoginAllowed(localRequest, "owner@stallorder.test", {
      ...localEnvironment,
      DATABASE_URL: "postgresql://postgres:postgres@db.example/postgres",
    })).toBe(false);
  });
});
