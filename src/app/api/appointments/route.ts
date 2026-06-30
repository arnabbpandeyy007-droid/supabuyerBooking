import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"
import { isSlotBookable } from "@/lib/availability"

const schema = z.object({
  serviceId: z.string().min(1),
  staffId: z.string().min(1),
  customerId: z.string().min(1),
  startTime: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid start time"),
  status: z.enum(["confirmed", "pending", "completed", "cancelled", "no_show"]).default("confirmed"),
  source: z.enum(["online", "walk_in", "staff_created"]).default("staff_created"),
  notes: z.string().optional(),
  internalNotes: z.string().optional(),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  paymentStatus: z.enum(["paid", "partial", "pay_later"]).default("pay_later"),
  depositPaid: z.coerce.number().min(0).default(0),
  reminderChannels: z.array(z.string()).optional(),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { user, org } = await requireOrg()
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const {
    serviceId, staffId, customerId, startTime, status, source,
    notes, internalNotes, discount, tax, paymentStatus, depositPaid,
    reminderChannels,
  } = parsed.data

  const service = await db.service.findFirst({ where: { id: serviceId, organizationId: org.id, isActive: true } })
  if (!service) return NextResponse.json({ error: "Service not found" }, { status: 404 })

  const staff = await db.staffProfile.findFirst({ where: { id: staffId, organizationId: org.id, isActive: true } })
  if (!staff) return NextResponse.json({ error: "Staff not found" }, { status: 404 })

  const customer = await db.customer.findFirst({ where: { id: customerId, organizationId: org.id } })
  if (!customer) return NextResponse.json({ error: "Customer not found" }, { status: 404 })

  const start = new Date(startTime)
  const end = new Date(start.getTime() + service.durationMin * 60_000)

  // Walk-ins skip conflict checks (per brief)
  if (source !== "walk_in") {
    const bookable = await isSlotBookable({ organizationId: org.id, serviceId, staffId, startTime: start, endTime: end })
    if (!bookable.ok) return NextResponse.json({ error: bookable.reason ?? "Slot not bookable" }, { status: 409 })
  }

  // Calculate total: price - discount + tax
  const price = service.price
  const total = Math.max(0, price - discount) + tax

  const appt = await db.appointment.create({
    data: {
      organizationId: org.id,
      serviceId,
      staffId,
      customerId,
      startTime: start,
      endTime: end,
      status,
      source,
      notes,
      internalNotes,
      price,
      discount,
      tax,
      total,
      paymentStatus,
      depositPaid,
      reminderChannels: reminderChannels && reminderChannels.length > 0 ? reminderChannels.join(",") : null,
    },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.create",
    targetType: "appointment",
    targetId: appt.id,
    afterData: {
      service: service.name,
      staff: staff.name,
      customer: customer.email,
      start: start.toISOString(),
      source,
      price,
      discount,
      tax,
      total,
      paymentStatus,
    },
  })

  return NextResponse.json({ ok: true, id: appt.id, appointmentId: appt.id })
}

export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { org } = await requireOrg()
  const items = await db.appointment.findMany({
    where: { organizationId: org.id },
    include: { service: true, staff: true, customer: true },
    orderBy: { startTime: "desc" },
    take: 100,
  })
  return NextResponse.json({ items })
}
