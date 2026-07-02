/**
 * Multi-tenancy + auth helpers.
 *
 * This is the SQLite-equivalent of Postgres Row Level Security. Every
 * tenant-scoped query MUST go through `withOrg()` so the organizationId
 * filter is injected automatically. Skipping this helper is the same as
 * bypassing RLS — do NOT do it.
 */

import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { Prisma } from "@prisma/client"

export type RoleName = "owner" | "admin" | "staff"

export const PERMISSIONS = [
  "can_view_dashboard",
  "can_manage_staff",
  "can_manage_services",
  "can_manage_customers",
  "can_manage_appointments",
  "can_manage_billing",
  "can_manage_reports",
  "can_manage_settings",
  "can_view_audit_log",
] as const

export type Permission = typeof PERMISSIONS[number]

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  owner: [...PERMISSIONS],
  admin: [
    "can_view_dashboard",
    "can_manage_staff",
    "can_manage_services",
    "can_manage_customers",
    "can_manage_appointments",
    "can_manage_reports",
    "can_manage_settings",
    "can_view_audit_log",
  ],
  staff: [
    "can_view_dashboard",
    "can_manage_customers",
    "can_manage_appointments",
  ],
}

/**
 * Get the current session's user, or null if not authenticated.
 */
export async function getCurrentUser() {
  const session = await auth()
  if (!session?.user?.id) return null
  return session.user as { id: string; email: string; name?: string | null; image?: string | null }
}

/**
 * Get the user's active organization from their preferences,
 * falling back to their first membership.
 */
export async function getActiveOrg(userId: string) {
  const prefs = await db.userPreferences.findUnique({ where: { userId } })
  if (prefs?.activeOrgId) {
    const org = await db.organization.findUnique({ where: { id: prefs.activeOrgId } })
    if (org) return org
  }
  // Fall back to first membership
  const m = await db.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { organization: true },
  })
  return m?.organization ?? null
}

/**
 * Get the user's role in a given org.
 */
export async function getUserRole(userId: string, orgId: string): Promise<RoleName | null> {
  const m = await db.membership.findUnique({
    where: { userId_organizationId: { userId, organizationId: orgId } },
    include: { role: true },
  })
  return (m?.role?.name as RoleName) ?? null
}

/**
 * Require an authenticated session and active org.
 * Returns { user, org, role } on success, redirects to /auth/signin if not authed.
 */
export async function requireOrg() {
  const user = await getCurrentUser()
  if (!user) {
    redirect("/auth/signin")
  }
  const org = await getActiveOrg(user.id)
  if (!org) {
    redirect("/onboarding")
  }
  const role = await getUserRole(user.id, org.id)
  if (!role) {
    redirect("/onboarding")
  }
  return { user, org, role: role! }
}

/**
 * Require a specific permission. Throws 403 if missing.
 */
export async function requirePermission(permission: Permission) {
  const ctx = await requireOrg()
  if (!ROLE_PERMISSIONS[ctx.role].includes(permission)) {
    throw new Error(`Forbidden: missing permission ${permission}`)
  }
  return ctx
}

/**
 * The RLS-equivalent helper. Wraps a Prisma model delegate with an
 * `organizationId` filter so every query is automatically scoped.
 *
 * Usage:
 *   const services = await withOrg(orgId).service.findMany({ where: { isActive: true } })
 *
 * It does NOT add the filter to creates/updates — those must pass `organizationId`
 * explicitly through the data payload.
 */
export function withOrg(organizationId: string) {
  const wrap = <T extends Record<string, any>>(delegate: T): T => {
    return new Proxy(delegate, {
      get(target, prop, receiver) {
        const original = Reflect.get(target, prop, receiver)
        if (typeof original !== "function") return original
        return (...args: any[]) => {
          // Inject organizationId into findMany/findUnique/findFirst/count where
          if (typeof prop === "string" && ["findMany", "findFirst", "findUnique", "count", "aggregate", "groupBy"].includes(prop)) {
            if (args[0] && typeof args[0] === "object") {
              const where = (args[0].where ?? {}) as Record<string, any>
              // Combine with existing AND if any
              const existingAnd = where.AND
              const orgClause = { organizationId }
              where.AND = existingAnd ? [...(Array.isArray(existingAnd) ? existingAnd : [existingAnd]), orgClause] : [orgClause]
              args[0].where = where
            } else {
              args[0] = { where: { organizationId } }
            }
          }
          return (original as (...args: any[]) => any).apply(target, args)
        }
      },
    })
  }

  return {
    organization: db.organization,
    membership: wrap(db.membership),
    role: db.role,
    permission: db.permission,
    rolePermission: db.rolePermission,
    auditLog: wrap(db.auditLog),
    location: wrap(db.location),
    serviceCategory: wrap(db.serviceCategory),
    service: wrap(db.service),
    staffProfile: wrap(db.staffProfile),
    staffService: db.staffService,
    workingHours: wrap(db.workingHours),
    customer: wrap(db.customer),
    appointment: wrap(db.appointment),
    timeOff: wrap(db.timeOff),
    waitlistEntry: wrap(db.waitlistEntry),
    appointmentRecurrenceRule: wrap(db.appointmentRecurrenceRule),
    payment: wrap(db.payment),
    invoice: wrap(db.invoice),
    invoiceLineItem: db.invoiceLineItem,
    coupon: wrap(db.coupon),
    notificationTemplate: wrap(db.notificationTemplate),
    notificationLog: wrap(db.notificationLog),
    review: wrap(db.review),
    businessSettings: wrap(db.businessSettings),
    integration: wrap(db.integration),
    apiKey: wrap(db.apiKey),
    webhookEndpoint: wrap(db.webhookEndpoint),
    webhookEvent: db.webhookEvent,
    // Raw access — only use when truly org-agnostic (e.g. migrations, seeds)
    $raw: db,
  }
}

/**
 * Write an audit log entry. Sensitive-action callers MUST invoke this.
 */
export async function writeAuditLog(params: {
  organizationId: string
  actorId?: string
  actorEmail?: string
  action: string
  targetType?: string
  targetId?: string
  beforeData?: any
  afterData?: any
}) {
  const h = await headers()
  const ip = h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? undefined
  await db.auditLog.create({
    data: {
      organizationId: params.organizationId,
      actorId: params.actorId,
      actorEmail: params.actorEmail,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      beforeData: params.beforeData ? JSON.stringify(params.beforeData) : null,
      afterData: params.afterData ? JSON.stringify(params.afterData) : null,
      ipAddress: ip,
    },
  })
}
