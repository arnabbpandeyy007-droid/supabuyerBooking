import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const patchSchema = z.object({
  isActive: z.boolean().optional(),
  isOnline: z.boolean().optional(),
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  durationMin: z.number().int().min(5).optional(),
  price: z.number().min(0).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  categoryId: z.string().nullable().optional(),
  bufferBeforeMin: z.number().int().min(0).optional(),
  bufferAfterMin: z.number().int().min(0).optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_services")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const existing = await db.service.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const updated = await db.service.update({ where: { id }, data: parsed.data })
  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "service.update",
    targetType: "service",
    targetId: id,
    beforeData: existing,
    afterData: updated,
  })
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_services")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const existing = await db.service.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const linkedAppointments = await db.appointment.findFirst({
    where: { serviceId: id, status: { in: ["pending", "confirmed", "completed"] } }
  })
  if (linkedAppointments) {
    return NextResponse.json({ error: "Cannot delete service with active bookings. Please deactivate it instead." }, { status: 400 })
  }

  await db.service.delete({ where: { id } })
  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "service.delete",
    targetType: "service",
    targetId: id,
    beforeData: existing,
  })
  return NextResponse.json({ ok: true })
}
