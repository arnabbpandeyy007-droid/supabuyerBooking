import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"

const patchSchema = z.object({
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]).optional(),
  notes: z.string().optional(),
  cancellationReason: z.string().optional(),
  startTime: z.string().refine((v) => !isNaN(Date.parse(v))).optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const existing = await db.appointment.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const data: any = {}
  if (parsed.data.status) data.status = parsed.data.status
  if (parsed.data.notes !== undefined) data.notes = parsed.data.notes
  if (parsed.data.cancellationReason) data.cancellationReason = parsed.data.cancellationReason
  if (parsed.data.startTime) {
    const start = new Date(parsed.data.startTime)
    data.startTime = start
    const service = await db.service.findUnique({ where: { id: existing.serviceId } })
    if (service) data.endTime = new Date(start.getTime() + service.durationMin * 60_000)
  }

  const updated = await db.appointment.update({ where: { id }, data })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.update",
    targetType: "appointment",
    targetId: id,
    beforeData: { status: existing.status, startTime: existing.startTime },
    afterData: { status: updated.status, startTime: updated.startTime, cancellationReason: updated.cancellationReason },
  })

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const existing = await db.appointment.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  await db.appointment.delete({ where: { id } })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.delete",
    targetType: "appointment",
    targetId: id,
    beforeData: { startTime: existing.startTime, status: existing.status },
  })

  return NextResponse.json({ ok: true })
}
