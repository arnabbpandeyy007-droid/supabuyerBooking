import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const schema = z.object({
  organizationId: z.string(),
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  bio: z.string().optional(),
  locationId: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isActive: z.boolean(),
  serviceIds: z.array(z.string()),
})

// Default working hours: Mon-Fri 9-17
const DEFAULT_WORKING_HOURS = [
  { dayOfWeek: 1, startTime: "09:00", endTime: "17:00" },
  { dayOfWeek: 2, startTime: "09:00", endTime: "17:00" },
  { dayOfWeek: 3, startTime: "09:00", endTime: "17:00" },
  { dayOfWeek: 4, startTime: "09:00", endTime: "17:00" },
  { dayOfWeek: 5, startTime: "09:00", endTime: "17:00" },
]

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const { user, org, role } = await requireOrg()
  if (org.id !== parsed.data.organizationId) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  if (!ROLE_PERMISSIONS[role].includes("can_manage_staff")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const { serviceIds, ...data } = parsed.data
  const staff = await db.staffProfile.create({
    data: {
      organizationId: org.id,
      name: data.name,
      email: data.email,
      phone: data.phone,
      bio: data.bio,
      locationId: data.locationId || null,
      color: data.color,
      isActive: data.isActive,
      services: serviceIds.length > 0 ? { create: serviceIds.map((sid) => ({ serviceId: sid })) } : undefined,
      workingHours: { create: DEFAULT_WORKING_HOURS.map((wh) => ({ ...wh, organizationId: org.id })) },
    },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "staff.create",
    targetType: "staff",
    targetId: staff.id,
    afterData: { name: staff.name },
  })

  return NextResponse.json({ ok: true, id: staff.id })
}
