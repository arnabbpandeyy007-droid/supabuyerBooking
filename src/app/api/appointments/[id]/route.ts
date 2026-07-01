import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"

const patchSchema = z.object({
  status: z.enum(["pending", "confirmed", "completed", "cancelled", "no_show"]).optional(),
  notes: z.string().nullable().optional(),
  internalNotes: z.string().nullable().optional(),
  cancellationReason: z.string().optional(),
  startTime: z.string().refine((v) => !isNaN(Date.parse(v))).optional(),
  serviceId: z.string().optional(),
  staffId: z.string().nullable().optional(),
  customerId: z.string().optional(),
  discount: z.coerce.number().min(0).optional(),
  tax: z.coerce.number().min(0).optional(),
  paymentStatus: z.enum(["paid", "partial", "pay_later"]).optional(),
  depositPaid: z.coerce.number().min(0).optional(),
})

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const existing = await db.appointment.findFirst({
    where: { id, organizationId: org.id },
    include: { service: true },
  })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  const body = await req.json().catch(() => null)
  const parsed = patchSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const data: any = {}

  if (parsed.data.status) data.status = parsed.data.status
  if (parsed.data.notes !== undefined) data.notes = parsed.data.notes
  if (parsed.data.internalNotes !== undefined) data.internalNotes = parsed.data.internalNotes
  if (parsed.data.cancellationReason) data.cancellationReason = parsed.data.cancellationReason
  if (parsed.data.paymentStatus) data.paymentStatus = parsed.data.paymentStatus
  if (parsed.data.depositPaid !== undefined) data.depositPaid = parsed.data.depositPaid

  // If service changed, update price + recompute end time
  let newService = existing.service
  if (parsed.data.serviceId && parsed.data.serviceId !== existing.serviceId) {
    const svc = await db.service.findFirst({ where: { id: parsed.data.serviceId, organizationId: org.id, isActive: true } })
    if (!svc) return NextResponse.json({ error: "Service not found" }, { status: 404 })
    data.serviceId = svc.id
    data.price = svc.price
    newService = svc
  }

  // If staff changed, validate they can deliver the service
  if (parsed.data.staffId !== undefined && parsed.data.staffId !== existing.staffId) {
    if (parsed.data.staffId) {
      const staff = await db.staffProfile.findFirst({ where: { id: parsed.data.staffId, organizationId: org.id, isActive: true } })
      if (!staff) return NextResponse.json({ error: "Staff not found" }, { status: 404 })
      const link = await db.staffService.findUnique({ where: { staffId_serviceId: { staffId: parsed.data.staffId, serviceId: data.serviceId ?? existing.serviceId } } })
      if (!link) return NextResponse.json({ error: "Staff is not trained for this service" }, { status: 400 })
    }
    data.staffId = parsed.data.staffId
  }

  // If customer changed, validate
  if (parsed.data.customerId && parsed.data.customerId !== existing.customerId) {
    const cust = await db.customer.findFirst({ where: { id: parsed.data.customerId, organizationId: org.id } })
    if (!cust) return NextResponse.json({ error: "Customer not found" }, { status: 404 })
    data.customerId = parsed.data.customerId
  }

  // Handle time change
  let startTime = existing.startTime
  if (parsed.data.startTime) {
    startTime = new Date(parsed.data.startTime)
    data.startTime = startTime
    data.endTime = new Date(startTime.getTime() + newService.durationMin * 60_000)
  }

  // Recalculate total if discount/tax/price changed
  if (parsed.data.discount !== undefined || parsed.data.tax !== undefined || parsed.data.serviceId) {
    const discount = parsed.data.discount ?? existing.discount
    const tax = parsed.data.tax ?? existing.tax
    const price = data.price ?? existing.price
    data.discount = discount
    data.tax = tax
    data.total = Math.max(0, price - discount) + tax
  }

  const updated = await db.appointment.update({ where: { id }, data })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.update",
    targetType: "appointment",
    targetId: id,
    beforeData: {
      status: existing.status,
      startTime: existing.startTime,
      staffId: existing.staffId,
      serviceId: existing.serviceId,
      customerId: existing.customerId,
      discount: existing.discount,
      tax: existing.tax,
      paymentStatus: existing.paymentStatus,
    },
    afterData: {
      status: updated.status,
      startTime: updated.startTime,
      staffId: updated.staffId,
      serviceId: updated.serviceId,
      customerId: updated.customerId,
      discount: updated.discount,
      tax: updated.tax,
      paymentStatus: updated.paymentStatus,
    },
  })

  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const existing = await db.appointment.findFirst({
    where: { id, organizationId: org.id },
    include: { service: true, customer: true },
  })
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 })

  // Capture full snapshot for potential undo
  const snapshot = {
    serviceId: existing.serviceId,
    staffId: existing.staffId,
    customerId: existing.customerId,
    startTime: existing.startTime.toISOString(),
    status: existing.status,
    source: existing.source,
    notes: existing.notes,
    internalNotes: existing.internalNotes,
    discount: existing.discount,
    tax: existing.tax,
    paymentStatus: existing.paymentStatus,
  }

  await db.appointment.delete({ where: { id } })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.delete",
    targetType: "appointment",
    targetId: id,
    beforeData: snapshot,
  })

  return NextResponse.json({ ok: true, snapshot })
}
