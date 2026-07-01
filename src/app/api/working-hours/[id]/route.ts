import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const patchSchema = z.object({
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  isWorking: z.boolean().optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_staff")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const existing = await db.workingHours.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const updated = await db.workingHours.update({ where: { id }, data: parsed.data })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "working_hours.update",
    targetType: "working_hours",
    targetId: id,
    beforeData: { startTime: existing.startTime, endTime: existing.endTime, isWorking: existing.isWorking },
    afterData: { startTime: updated.startTime, endTime: updated.endTime, isWorking: updated.isWorking },
  })

  return NextResponse.json({ ok: true })
}
