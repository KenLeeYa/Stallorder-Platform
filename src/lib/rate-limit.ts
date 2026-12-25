import "server-only";

import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

type RateLimitOptions = { scope: string; identifier: string; limit: number; windowMs: number };

const MAX_BUCKETS_PER_SCOPE = 10_000;

type PublicRateLimitOptions = {
  scope: string;
  sourceIdentifier: string;
  resourceIdentifier: string;
  sourceLimit: number;
  resourceLimit: number;
  windowMs: number;
};

type Bucket = { count: number; expiresAt: Date; acquired: boolean };

async function incrementBucket(
  options: RateLimitOptions & { cleanup?: "current-key" },
  now: Date,
  lease: boolean,
) {
  const key = createHash("sha256").update(`${options.scope}:${options.identifier}`).digest("hex");
  const expiresAt = new Date(now.getTime() + options.windowMs);
  // An active row cannot increase cardinality. PostgreSQL rechecks the predicate after a row wait.
  const [active] = await prisma.$queryRaw<Bucket[]>`
    with acquired as (
      update public.rate_limit_buckets
      set count = count + 1,
          expires_at = case when ${lease} then greatest(expires_at, ${expiresAt}) else expires_at end,
          updated_at = ${now}
      where key = ${key} and scope = ${options.scope} and expires_at > ${now}
        and (${!lease} or count < ${options.limit})
      returning count, expires_at as "expiresAt", true as acquired
    )
    select * from acquired
    union all
    select count, expires_at as "expiresAt", false as acquired
    from public.rate_limit_buckets
    where ${lease} and key = ${key} and scope = ${options.scope}
      and expires_at > ${now} and count >= ${options.limit}
      and not exists (select 1 from acquired)
  `;
  if (active) return active;

  return prisma.$transaction(async (tx) => {
    // Count in a new READ COMMITTED snapshot after the preceding admission commits.
    await tx.$executeRaw`
      select pg_advisory_xact_lock(hashtextextended(${`rate-limit-cardinality:${options.scope}`}, 0))
    `;
    const [bucket] = await tx.$queryRaw<Bucket[]>`
      with expired as (
        select key from public.rate_limit_buckets
        where ${options.cleanup !== "current-key"} and expires_at <= ${now} and key <> ${key}
        order by expires_at asc
        limit 100
        for update skip locked
      ), cleanup as (
        delete from public.rate_limit_buckets buckets
        using expired where buckets.key = expired.key
      ), cardinality as (
        select count(*)::integer as bucket_count from public.rate_limit_buckets
        where scope = ${options.scope} and expires_at > ${now}
      ), acquired as (
        insert into public.rate_limit_buckets (key, scope, count, expires_at, updated_at)
        select ${key}, ${options.scope}, 1, ${expiresAt}, ${now}
        from cardinality
        where bucket_count < ${MAX_BUCKETS_PER_SCOPE} or exists (
          select 1 from public.rate_limit_buckets
          where key = ${key} and scope = ${options.scope} and expires_at > ${now}
        )
        on conflict (key) do update set
          scope = excluded.scope,
          count = case
            when public.rate_limit_buckets.expires_at <= ${now} then 1
            else public.rate_limit_buckets.count + 1
          end,
          expires_at = case
            when public.rate_limit_buckets.expires_at <= ${now} then excluded.expires_at
            when ${lease} then greatest(public.rate_limit_buckets.expires_at, excluded.expires_at)
            else public.rate_limit_buckets.expires_at
          end,
          updated_at = ${now}
        where ${!lease} or public.rate_limit_buckets.expires_at <= ${now}
          or public.rate_limit_buckets.count < ${options.limit}
        returning count, expires_at as "expiresAt"
      )
      select count, "expiresAt", true as acquired from acquired
      union all
      select count, expires_at as "expiresAt", false as acquired
      from public.rate_limit_buckets
      where ${lease} and key = ${key} and not exists (select 1 from acquired)
      limit 1
    `;
    return bucket;
  }, { isolationLevel: "ReadCommitted" });
}

export async function checkRateLimit(options: RateLimitOptions & { cleanup?: "current-key" }) {
  const now = new Date();
  const bucket = await incrementBucket(options, now, false);
  if (!bucket) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(options.windowMs / 1000)),
    };
  }

  return {
    allowed: bucket.count <= options.limit,
    remaining: Math.max(0, options.limit - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.expiresAt.getTime() - now.getTime()) / 1000)),
  };
}

export async function releaseRateLimitToken(
  options: Pick<RateLimitOptions, "scope" | "identifier">,
) {
  const key = createHash("sha256").update(`${options.scope}:${options.identifier}`).digest("hex");
  const now = new Date();
  await prisma.$executeRaw`
    update public.rate_limit_buckets
    set
      count = greatest(count - 1, 0),
      updated_at = ${now}
    where key = ${key}
      and expires_at > ${now}
  `;
}

export async function resetRateLimitBucket(
  options: Pick<RateLimitOptions, "scope" | "identifier">,
) {
  const key = createHash("sha256").update(`${options.scope}:${options.identifier}`).digest("hex");
  await prisma.$executeRaw`
    delete from public.rate_limit_buckets
    where key = ${key}
      and scope = ${options.scope}
  `;
}

export async function acquireRateLimitLease(options: RateLimitOptions) {
  const now = new Date();
  const bucket = await incrementBucket(options, now, true);
  if (!bucket?.acquired) {
    return {
      allowed: false as const,
      remaining: 0,
      retryAfterSeconds: bucket
        ? Math.max(1, Math.ceil((bucket.expiresAt.getTime() - now.getTime()) / 1000))
        : Math.max(1, Math.ceil(options.windowMs / 1000)),
      release: async () => undefined,
    };
  }

  let released = false;
  return {
    allowed: true as const,
    remaining: Math.max(0, options.limit - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.expiresAt.getTime() - now.getTime()) / 1000)),
    release: async () => {
      if (released) return;
      released = true;
      await releaseRateLimitToken(options);
    },
  };
}

export async function checkPublicRateLimit(options: PublicRateLimitOptions) {
  const source = await checkRateLimit({
    scope: `${options.scope}:source`,
    identifier: options.sourceIdentifier,
    limit: options.sourceLimit,
    windowMs: options.windowMs,
  });
  if (!source.allowed) return source;

  return checkRateLimit({
    scope: `${options.scope}:resource`,
    identifier: options.resourceIdentifier,
    limit: options.resourceLimit,
    windowMs: options.windowMs,
  });
}
