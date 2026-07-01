import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const schema = z.object({
  // General
  businessName: z.string().nullable().optional(),
  taxId: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  postalCode: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  // Social
  facebook: z.string().nullable().optional(),
  instagram: z.string().nullable().optional(),
  twitter: z.string().nullable().optional(),
  linkedin: z.string().nullable().optional(),
  // Appointment Rules
  bookingLeadTimeMin: z.coerce.number().int().min(0).optional(),
  bookingMaxAdvanceDays: z.coerce.number().int().min(1).optional(),
  cancellationPolicyHours: z.coerce.number().int().min(0).optional(),
  bufferBetweenApptsMin: z.coerce.number().int().min(0).optional(),
  slotDurationMin: z.coerce.number().int().min(5).optional(),
  requireDeposit: z.boolean().optional(),
  depositAmount: z.coerce.number().min(0).optional(),
  depositType: z.enum(["fixed", "percentage"]).optional(),
  allowCustomerCancel: z.boolean().optional(),
  allowCustomerReschedule: z.boolean().optional(),
  reminderLeadHours: z.string().optional(),
  // Online Booking
  publicBookingEnabled: z.boolean().optional(),
  requireApproval: z.boolean().optional(),
  maxBookingsPerDay: z.coerce.number().int().min(0).optional(),
  bookingPageTitle: z.string().nullable().optional(),
  bookingPageDescription: z.string().nullable().optional(),
  // Appearance
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  // Organization-level
  orgName: z.string().optional(),
  timezone: z.string().optional(),
  currency: z.string().optional(),
  dateFormat: z.string().optional(),
  timeFormat: z.string().optional(),
  language: z.string().optional(),
})

export async function PATCH(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_settings")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const { orgName, timezone, currency, dateFormat, timeFormat, language, ...settingsData } = parsed.data

  // Update organization-level fields
  const orgUpdates: any = {}
  if (orgName !== undefined) orgUpdates.name = orgName
  if (timezone !== undefined) orgUpdates.timezone = timezone
  if (currency !== undefined) orgUpdates.currency = currency
  if (dateFormat !== undefined) orgUpdates.dateFormat = dateFormat
  if (timeFormat !== undefined) orgUpdates.timeFormat = timeFormat
  if (language !== undefined) orgUpdates.language = language
  if (parsed.data.brandColor) orgUpdates.primaryColor = parsed.data.brandColor

  if (Object.keys(orgUpdates).length > 0) {
    await db.organization.update({ where: { id: org.id }, data: orgUpdates })
  }

  // Upsert business settings
  const updated = await db.businessSettings.upsert({
    where: { organizationId: org.id },
    update: settingsData,
    create: { organizationId: org.id, ...settingsData },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "settings.update",
    targetType: "business_settings",
    targetId: updated.id,
    afterData: parsed.data,
  })

  return NextResponse.json({ ok: true })
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { org } = await requireOrg()
  const settings = await db.businessSettings.findUnique({ where: { organizationId: org.id } })
  return NextResponse.json({ org, settings })
}
