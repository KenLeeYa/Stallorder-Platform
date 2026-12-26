import "server-only";

import type { UserRole } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { getPagePrincipal, getRequestPrincipal, type SessionPrincipal } from "@/lib/auth";
import { recordAuditEvent } from "@/lib/audit";
import { loginPathForReturnPath } from "@/lib/login-routing";
import { prisma } from "@/lib/prisma";
import {
  authorizedStallIdsForPermission,
  hasPermission,
  resolvePrimaryRole,
  type Permission,
} from "@/lib/rbac";
import { checkRateLimit } from "@/lib/rate-limit";
import { createRequestId, hashClientIp } from "@/lib/security";
import { getWorkspaceAccess } from "@/lib/workspace";
import { entitlementErrorResponse } from "@/server/billing/entitlement-http";
import { entitlementService } from "@/server/billing/entitlement-service";

const permissionFeatureCodes = new Map<Permission, string>([
  ["VIEW_KDS", "KDS"],
  ["UPDATE_PRODUCTION_TASKS", "KDS"],
  ["MANAGE_KDS", "KDS"],
  ["MANAGE_CDS", "CDS"],
  ["MANAGE_CAPACITY", "WAIT_TIME_QUOTE"],
  ["OPERATE_CAPACITY", "WAIT_TIME_QUOTE"],
  ["VIEW_CASH_SHIFT", "CASH_SHIFT"],
  ["MANAGE_CASH_SHIFT", "CASH_SHIFT"],
  ["REVIEW_CASH_SHIFT", "CASH_RECONCILIATION"],
  ["MANAGE_STALL_LOCATIONS", "STALL_LOCATION"],
  ["MANAGE_STALL_SCHEDULES", "STALL_SCHEDULE"],
  ["MANAGE_MARKET_EVENTS", "STALL_SCHEDULE"],
  ["MANAGE_LINE_INTEGRATION", "LINE_NOTIFICATIONS"],
  ["MANAGE_DELIVERY_INTEGRATIONS", "DELIVERY_PLATFORM_INTEGRATIONS"],
]);

export async function findStallAccess(principal: SessionPrincipal, stallSlug: string) {
  const stall = await prisma.stall.findFirst({
    where: {
      slug: stallSlug,
      isActive: true,
      organization: {
        status: {
          in: ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD", "SUSPENDED", "CANCELLED"],
        },
      },
    },
    include: { organization: true },
  });
  if (!stall) return null;

  if (principal.user.platformRole === "PLATFORM_ADMIN") {
    return { stall, role: "PLATFORM_ADMIN" as UserRole, roles: ["PLATFORM_ADMIN" as UserRole] };
  }

  const [organizationMemberships, stallMemberships] = await Promise.all([
    prisma.organizationMembership.findMany({
      where: {
        organizationId: stall.organizationId,
        profileId: principal.user.id,
        isActive: true,
      },
    }),
    prisma.stallMembership.findMany({
      where: {
        organizationId: stall.organizationId,
        profileId: principal.user.id,
        stallId: stall.id,
        isActive: true,
      },
    }),
  ]);

  const roles = [
    ...organizationMemberships
      .filter((membership) => (
        membership.role === "ORGANIZATION_OWNER"
        || membership.allStalls
        || stallMemberships.length > 0
      ))
      .map((membership) => membership.role),
    ...stallMemberships.map((membership) => membership.role),
  ];
  const role = resolvePrimaryRole(roles);

  return role ? { stall, role, roles } : null;
}

export async function requirePagePermission(stallSlug: string, permission: Permission, returnPath: string) {
  const principal = await getPagePrincipal();
  if (!principal) redirect(loginPathForReturnPath(returnPath));

  const access = await findStallAccess(principal, stallSlug);
  if (!access || !access.roles.some((role) => hasPermission(role, permission))) notFound();

  return { principal, ...access };
}

// Reuse live session and membership checks without charging another API request per event.
export async function canContinueStaffStream(
  request: Request,
  stallSlug: string,
  stallId: string,
  profileId: string,
  permission: "VIEW_ORDERS" | "VIEW_KDS",
) {
  const principal = await getRequestPrincipal(request);
  if (!principal || principal.user.id !== profileId) return false;
  const access = await findStallAccess(principal, stallSlug);
  return access?.stall.id === stallId && access.roles.some((role) => hasPermission(role, permission));
}

export async function authorizeApiRequest(
  request: Request,
  stallSlug: string,
  permission: Permission,
  requestId: string = createRequestId(),
) {
  const principal = await getRequestPrincipal(request);
  if (!principal) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "請先登入。" },
        { status: 401, headers: { "x-request-id": requestId } },
      ),
    };
  }

  const apiLimit = await checkRateLimit({
    scope: "authenticated-api",
    identifier: principal.user.id,
    limit: 300,
    windowMs: 5 * 60_000,
  });
  if (!apiLimit.allowed) {
    await recordAuditEvent({
      action: "RATE_LIMIT_HIT",
      entityType: "AUTHENTICATED_API",
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "操作過於頻繁，請稍後再試。" },
        {
          status: 429,
          headers: { "retry-after": String(apiLimit.retryAfterSeconds), "x-request-id": requestId },
        },
      ),
    };
  }

  const access = await findStallAccess(principal, stallSlug);
  if (!access) {
    await recordAuditEvent({
      action: "AUTHORIZATION_DENIED",
      entityType: "STALL",
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "找不到指定資源。" },
        { status: 404, headers: { "x-request-id": requestId } },
      ),
    };
  }

  if (!access.roles.some((role) => hasPermission(role, permission))) {
    await recordAuditEvent({
      action: "AUTHORIZATION_DENIED",
      entityType: "STALL",
      entityId: access.stall.id,
      outcome: "DENIED",
      requestId,
      stallId: access.stall.id,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
      metadata: { permission, role: access.roles.join(",") },
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "您的角色沒有執行此操作的權限。" },
        { status: 403, headers: { "x-request-id": requestId } },
      ),
    };
  }

  const featureCode = permissionFeatureCodes.get(permission);
  if (featureCode) {
    try {
      await entitlementService.assertFeatureIncluded(access.stall.organizationId, featureCode);
    } catch (error) {
      const response = entitlementErrorResponse(error, requestId);
      if (response) return { ok: false as const, response };
      throw error;
    }
  }

  return { ok: true as const, requestId, principal, ...access };
}

export async function requirePlatformAdminPage(returnPath = "/admin/billing") {
  const principal = await getPagePrincipal();
  if (!principal) redirect(`/login?next=${encodeURIComponent(returnPath)}`);
  if (principal.user.platformRole !== "PLATFORM_ADMIN") notFound();
  return principal;
}

export async function authorizePlatformAdminApiRequest(
  request: Request,
  options: { rateLimitCleanup?: "current-key" } = {},
) {
  const requestId = createRequestId();
  const principal = await getRequestPrincipal(request);
  if (!principal) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "請先登入。" },
        { status: 401, headers: { "x-request-id": requestId } },
      ),
    };
  }
  const apiLimit = await checkRateLimit({
    scope: "platform-billing-api",
    identifier: principal.user.id,
    limit: 180,
    windowMs: 5 * 60_000,
    cleanup: options.rateLimitCleanup,
  });
  if (!apiLimit.allowed) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "操作過於頻繁，請稍後再試。" },
        { status: 429, headers: { "retry-after": String(apiLimit.retryAfterSeconds), "x-request-id": requestId } },
      ),
    };
  }
  if (principal.user.platformRole !== "PLATFORM_ADMIN") {
    await recordAuditEvent({
      action: "AUTHORIZATION_DENIED",
      entityType: "PLATFORM_BILLING",
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "找不到指定資源。" },
        { status: 404, headers: { "x-request-id": requestId } },
      ),
    };
  }
  return { ok: true as const, principal, requestId };
}

export async function authorizeOrganizationApiRequest(
  request: Request,
  organizationId: string,
  permission: Permission,
  includeStallRoles = false,
  requestId: string = createRequestId(),
) {
  const principal = await getRequestPrincipal(request);
  if (!principal) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "請先登入。" },
        { status: 401, headers: { "x-request-id": requestId } },
      ),
    };
  }

  const apiLimit = await checkRateLimit({
    scope: "authenticated-api",
    identifier: principal.user.id,
    limit: 300,
    windowMs: 5 * 60_000,
  });
  if (!apiLimit.allowed) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "操作過於頻繁，請稍後再試。" },
        {
          status: 429,
          headers: { "retry-after": String(apiLimit.retryAfterSeconds), "x-request-id": requestId },
        },
      ),
    };
  }

  const workspaces = await getWorkspaceAccess(principal.user.id, principal.user.platformRole);
  const workspace = workspaces.find((candidate) => candidate.id === organizationId);
  if (!workspace) {
    await recordAuditEvent({
      action: "AUTHORIZATION_DENIED",
      entityType: "ORGANIZATION",
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "找不到指定資源。" },
        { status: 404, headers: { "x-request-id": requestId } },
      ),
    };
  }

  const authorizedStallIds = includeStallRoles
    ? authorizedStallIdsForPermission(workspace.stalls, permission)
    : [];
  const hasOrganizationPermission = workspace.roles.some((role) => hasPermission(role, permission))
    && (!includeStallRoles || workspace.canUseAllStalls);
  if (!hasOrganizationPermission && authorizedStallIds.length === 0) {
    await recordAuditEvent({
      organizationId: workspace.id,
      action: "AUTHORIZATION_DENIED",
      entityType: "ORGANIZATION",
      entityId: workspace.id,
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
      metadata: { permission, role: workspace.roles.join(",") },
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "您的角色沒有執行此操作的權限。" },
        { status: 403, headers: { "x-request-id": requestId } },
      ),
    };
  }

  return { ok: true as const, requestId, principal, workspace, authorizedStallIds };
}

export async function authorizeStallManagementApiRequest(
  request: Request,
  stallId: string,
  permission: Permission,
) {
  const requestId = createRequestId();
  const principal = await getRequestPrincipal(request);
  if (!principal) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "請先登入。" },
        { status: 401, headers: { "x-request-id": requestId } },
      ),
    };
  }

  const apiLimit = await checkRateLimit({
    scope: "authenticated-api",
    identifier: principal.user.id,
    limit: 300,
    windowMs: 5 * 60_000,
  });
  if (!apiLimit.allowed) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "操作過於頻繁，請稍後再試。" },
        {
          status: 429,
          headers: { "retry-after": String(apiLimit.retryAfterSeconds), "x-request-id": requestId },
        },
      ),
    };
  }

  const workspaces = await getWorkspaceAccess(principal.user.id, principal.user.platformRole);
  const workspace = workspaces.find((candidate) => candidate.stalls.some((stall) => stall.id === stallId));
  const workspaceStall = workspace?.stalls.find((stall) => stall.id === stallId);
  if (!workspace || !workspaceStall) {
    await recordAuditEvent({
      action: "AUTHORIZATION_DENIED",
      entityType: "STALL",
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "找不到指定資源。" },
        { status: 404, headers: { "x-request-id": requestId } },
      ),
    };
  }

  const roles = [...new Set([...workspace.roles, ...workspaceStall.roles])];
  if (!roles.some((role) => hasPermission(role, permission))) {
    await recordAuditEvent({
      organizationId: workspace.id,
      stallId,
      action: "AUTHORIZATION_DENIED",
      entityType: "STALL",
      entityId: stallId,
      outcome: "DENIED",
      requestId,
      actorProfileId: principal.user.id,
      ipHash: hashClientIp(request),
      metadata: { permission, role: roles.join(",") },
    });
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "您的角色沒有執行此操作的權限。" },
        { status: 403, headers: { "x-request-id": requestId } },
      ),
    };
  }

  return { ok: true as const, requestId, principal, workspace, workspaceStall, roles };
}
