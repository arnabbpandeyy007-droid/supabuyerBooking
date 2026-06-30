import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const schema = z.object({
  bookingLeadTimeMin: z.number().int().min(0),
  bookingMaxAdvanceDays: z.number().int().min(1),
  cancellationPolicyHours: z.number().int().min(0),
  bufferBetweenApptsMin: z.number().int().min(0),
  requireDeposit: z.boolean(),
  depositAmount: z.number().min(0),
  allowCustomerCancel: z.boolean(),
  allowCustomerReschedule: z.boolean(),
  reminderLeadHours: z.string(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
})

export async function PATCH(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_settings")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const updated = await db.businessSettings.upsert({
    where: { organizationId: org.id },
    update: parsed.data,
    create: { organizationId: org.id, ...parsed.data },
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
