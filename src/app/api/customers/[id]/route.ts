import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"

const patchSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  email: z.string().email().optional(),
  phone: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  marketingOptIn: z.boolean().optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const existing = await db.customer.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  // Check email uniqueness if changing
  if (parsed.data.email && parsed.data.email.toLowerCase() !== existing.email) {
    const dup = await db.customer.findUnique({ where: { organizationId_email: { organizationId: org.id, email: parsed.data.email.toLowerCase() } } })
    if (dup) return NextResponse.json({ error: "A customer with this email already exists" }, { status: 409 })
  }

  const data: any = {}
  if (parsed.data.firstName) data.firstName = parsed.data.firstName
  if (parsed.data.lastName) data.lastName = parsed.data.lastName
  if (parsed.data.email) data.email = parsed.data.email.toLowerCase()
  if (parsed.data.phone !== undefined) data.phone = parsed.data.phone
  if (parsed.data.notes !== undefined) data.notes = parsed.data.notes
  if (parsed.data.marketingOptIn !== undefined) data.marketingOptIn = parsed.data.marketingOptIn

  const updated = await db.customer.update({ where: { id }, data })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "customer.update",
    targetType: "customer",
    targetId: id,
    beforeData: { name: `${existing.firstName} ${existing.lastName}`, email: existing.email },
    afterData: { name: `${updated.firstName} ${updated.lastName}`, email: updated.email },
  })

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const existing = await db.customer.findFirst({ where: { id, organizationId: org.id } })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  await db.customer.delete({ where: { id } })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "customer.delete",
    targetType: "customer",
    targetId: id,
    beforeData: { name: `${existing.firstName} ${existing.lastName}`, email: existing.email },
  })

  return NextResponse.json({ ok: true })
}
