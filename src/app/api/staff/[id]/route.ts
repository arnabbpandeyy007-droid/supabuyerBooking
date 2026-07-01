import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().nullable().optional(),
  phone: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isActive: z.boolean().optional(),
  locationId: z.string().nullable().optional(),
  serviceIds: z.array(z.string()).optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_staff")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const existing = await db.staffProfile.findFirst({
    where: { id, organizationId: org.id },
    include: { services: true },
  })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const { serviceIds, ...data } = parsed.data
  const updateData: any = {}
  if (data.name) updateData.name = data.name
  if (data.email !== undefined) updateData.email = data.email
  if (data.phone !== undefined) updateData.phone = data.phone
  if (data.bio !== undefined) updateData.bio = data.bio
  if (data.color) updateData.color = data.color
  if (data.isActive !== undefined) updateData.isActive = data.isActive
  if (data.locationId !== undefined) updateData.locationId = data.locationId || null

  // Handle service reassignment
  if (serviceIds !== undefined) {
    const currentIds = existing.services.map((s) => s.serviceId)
    const toAdd = serviceIds.filter((sid) => !currentIds.includes(sid))
    const toRemove = currentIds.filter((sid) => !serviceIds.includes(sid))

    if (toRemove.length > 0) {
      await db.staffService.deleteMany({
        where: { staffId: id, serviceId: { in: toRemove } },
      })
    }
    if (toAdd.length > 0) {
      await db.staffService.createMany({
        data: toAdd.map((sid) => ({ staffId: id, serviceId: sid })),
      })
    }
  }

  const updated = await db.staffProfile.update({ where: { id }, data: updateData })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "staff.update",
    targetType: "staff",
    targetId: id,
    beforeData: { name: existing.name },
    afterData: { name: updated.name },
  })

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org, role } = await requireOrg()
  if (!ROLE_PERMISSIONS[role].includes("can_manage_staff")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const existing = await db.staffProfile.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  await db.staffProfile.delete({ where: { id } })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "staff.delete",
    targetType: "staff",
    targetId: id,
    beforeData: { name: existing.name },
  })

  return NextResponse.json({ ok: true })
}
