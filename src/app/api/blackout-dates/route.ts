import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const schema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  startDate: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid start date"),
  endDate: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid end date"),
  locationId: z.string().optional(),
  isRecurring: z.boolean().default(false),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_settings")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })
  }

  const start = new Date(parsed.data.startDate)
  start.setHours(0, 0, 0, 0)
  const end = new Date(parsed.data.endDate)
  end.setHours(23, 59, 59, 999)

  if (end < start) {
    return NextResponse.json({ error: "End date must be after start date" }, { status: 400 })
  }

  const blackout = await db.blackoutDate.create({
    data: {
      organizationId: org.id,
      title: parsed.data.title,
      description: parsed.data.description,
      startDate: start,
      endDate: end,
      locationId: parsed.data.locationId || null,
      isRecurring: parsed.data.isRecurring,
    },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "blackout_date.create",
    targetType: "blackout_date",
    targetId: blackout.id,
    afterData: { title: blackout.title, startDate: start, endDate: end },
  })

  return NextResponse.json({ ok: true, id: blackout.id })
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { org } = await requireOrg()
  const items = await db.blackoutDate.findMany({
    where: { organizationId: org.id },
    orderBy: { startDate: "desc" },
  })
  return NextResponse.json({ items })
}
