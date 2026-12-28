import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ transaction: vi.fn(), queryRaw: vi.fn(), executeRaw: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: mocks.transaction, $queryRaw: mocks.queryRaw, $executeRaw: mocks.executeRaw },
}));

describe("public rate limiting", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.transaction.mockImplementation((run) => run({
      $queryRaw: mocks.queryRaw, $executeRaw: mocks.executeRaw,
    }));
  });

  it("stops at the stable source budget before creating an attacker-selected resource bucket", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    mocks.queryRaw.mockResolvedValueOnce([{ count: 11, expiresAt }]);
    const { checkPublicRateLimit } = await import("./rate-limit");

    await expect(checkPublicRateLimit({
      scope: "public-test",
      sourceIdentifier: "stable-source",
      resourceIdentifier: "rotating-resource-id",
      sourceLimit: 10,
      resourceLimit: 5,
      windowMs: 60_000,
    })).resolves.toMatchObject({ allowed: false, remaining: 0 });

    expect(mocks.queryRaw).toHaveBeenCalledTimes(1);
    const sql = (mocks.queryRaw.mock.calls[0]?.[0] as TemplateStringsArray).join(" ");
    expect(sql).toContain("count = count + 1");
    expect(sql).toContain("expires_at >");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("can enforce the same request budget without sweeping other keys", async () => {
    mocks.queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: 181, expiresAt: new Date(Date.now() + 60_000) }]);
    const { checkRateLimit } = await import("./rate-limit");
    await expect(checkRateLimit({ scope: "platform-billing-api", identifier: "health-fixture",
      limit: 180, windowMs: 300_000, cleanup: "current-key" })).resolves.toMatchObject({ allowed: false, remaining: 0 });
    const [lock, scope] = mocks.executeRaw.mock.calls[0];
    expect(lock.join("?")).toContain("pg_advisory_xact_lock");
    expect(scope).toBe("rate-limit-cardinality:platform-billing-api");
    expect(mocks.queryRaw.mock.calls[1]).toContain(false);
  });

  it("checks the resource budget only after the stable source is accepted", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    mocks.queryRaw
      .mockResolvedValueOnce([{ count: 1, expiresAt }])
      .mockResolvedValueOnce([{ count: 6, expiresAt }]);
    const { checkPublicRateLimit } = await import("./rate-limit");

    await expect(checkPublicRateLimit({
      scope: "public-test",
      sourceIdentifier: "stable-source",
      resourceIdentifier: "resource-id",
      sourceLimit: 10,
      resourceLimit: 5,
      windowMs: 60_000,
    })).resolves.toMatchObject({ allowed: false, remaining: 0 });

    expect(mocks.queryRaw).toHaveBeenCalledTimes(2);
  });

  it("fails closed without inserting when a scope reaches its hard bucket limit", async () => {
    mocks.queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    const { checkRateLimit } = await import("./rate-limit");

    await expect(checkRateLimit({
      scope: "public-test:source",
      identifier: "new-attacker-source",
      limit: 10,
      windowMs: 60_000,
    })).resolves.toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
    });
    expect(mocks.executeRaw.mock.invocationCallOrder[0]).toBeLessThan(mocks.queryRaw.mock.invocationCallOrder[1]);
    const sql = mocks.queryRaw.mock.calls[1][0].join("?");
    expect(sql).toContain("limit 100");
    expect(sql).toContain("for update skip locked");
    expect(sql).toContain("key <> ?");
    expect(sql).toContain("bucket_count <");
    expect(sql).toContain("and expires_at >");
    expect(mocks.queryRaw.mock.calls[1]).toContain(10_000);
  });

  it("acquires a concurrency lease atomically and releases it once", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    mocks.queryRaw.mockResolvedValueOnce([{ count: 1, expiresAt, acquired: true }]);
    mocks.executeRaw.mockResolvedValue(1);
    const { acquireRateLimitLease } = await import("./rate-limit");

    const lease = await acquireRateLimitLease({
      scope: "stream-test",
      identifier: "profile:stall",
      limit: 2,
      windowMs: 60_000,
    });
    expect(lease.allowed).toBe(true);
    await lease.release();
    await lease.release();
    expect(mocks.executeRaw).toHaveBeenCalledTimes(1);
    const sql = (mocks.queryRaw.mock.calls.at(-1)?.[0] as TemplateStringsArray).join(" ");
    expect(sql).toContain("count <");
    expect(sql).toContain("returning count");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a saturated active lease without taking the scope lock", async () => {
    mocks.queryRaw.mockResolvedValueOnce([{ count: 2, expiresAt: new Date(Date.now() + 60_000), acquired: false }]);
    const { acquireRateLimitLease } = await import("./rate-limit");
    const lease = await acquireRateLimitLease({
      scope: "stream-test", identifier: "profile:stall", limit: 2, windowMs: 60_000,
    });
    expect(lease.allowed).toBe(false);
    await lease.release();
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.executeRaw).not.toHaveBeenCalled();
    const sql = mocks.queryRaw.mock.calls[0][0].join("?");
    expect(sql).toContain("false as acquired");
    expect(sql).toContain("count >= ?");
    expect(sql).toContain("not exists (select 1 from acquired)");
  });

  it("does not mutate or release a denied concurrency lease", async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    mocks.queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: 2, expiresAt, acquired: false }]);
    const { acquireRateLimitLease } = await import("./rate-limit");

    const lease = await acquireRateLimitLease({
      scope: "stream-test",
      identifier: "profile:stall",
      limit: 2,
      windowMs: 60_000,
    });
    expect(lease.allowed).toBe(false);
    await lease.release();
    expect(mocks.executeRaw).toHaveBeenCalledTimes(1);
    expect(mocks.executeRaw.mock.calls[0][1]).toBe("rate-limit-cardinality:stream-test");
    expect(mocks.queryRaw.mock.calls[1][0].join("?")).toContain("count <");
  });

  it("resets a failure bucket by both key and scope", async () => {
    mocks.executeRaw.mockResolvedValueOnce(1);
    const { resetRateLimitBucket } = await import("./rate-limit");
    await resetRateLimitBucket({ scope: "login-account-failure", identifier: "account" });
    const sql = (mocks.executeRaw.mock.calls[0]?.[0] as TemplateStringsArray).join(" ");
    expect(sql).toContain("delete from public.rate_limit_buckets");
    expect(sql).toContain("and scope =");
  });
});
