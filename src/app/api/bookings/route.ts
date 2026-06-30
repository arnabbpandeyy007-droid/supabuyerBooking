import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { isSlotBookable } from "@/lib/availability"
import { writeAuditLog } from "@/lib/tenant"

const schema = z.object({
  slug: z.string(),
  serviceId: z.string(),
  staffId: z.string(),
  startTime: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid start time"),
  customer: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.string().email(),
    phone: z.string().optional(),
    notes: z.string().optional(),
  }),
  notes: z.string().optional(),
})

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })
  }

  const { slug, serviceId, staffId, startTime, customer, notes } = parsed.data
  const org = await db.organization.findUnique({ where: { slug } })
  if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 })

  const service = await db.service.findFirst({
    where: { id: serviceId, organizationId: org.id, isActive: true, isOnline: true },
  })
  if (!service) return NextResponse.json({ error: "Service unavailable" }, { status: 404 })

  const start = new Date(startTime)
  const end = new Date(start.getTime() + service.durationMin * 60_000)

  const bookable = await isSlotBookable({
    organizationId: org.id,
    serviceId,
    staffId,
    startTime: start,
    endTime: end,
  })
  if (!bookable.ok) {
    return NextResponse.json({ error: bookable.reason ?? "Slot not bookable" }, { status: 409 })
  }

  // Upsert customer by email within this org
  const dbCustomer = await db.customer.upsert({
    where: { organizationId_email: { organizationId: org.id, email: customer.email.toLowerCase() } },
    update: {
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
    },
    create: {
      organizationId: org.id,
      email: customer.email.toLowerCase(),
      firstName: customer.firstName,
      lastName: customer.lastName,
      phone: customer.phone,
    },
  })

  const appt = await db.appointment.create({
    data: {
      organizationId: org.id,
      serviceId,
      staffId,
      customerId: dbCustomer.id,
      startTime: start,
      endTime: end,
      status: "confirmed",
      source: "online",
      notes,
      price: service.price,
    },
    include: { service: true, staff: true, customer: true },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorEmail: customer.email,
    action: "appointment.create",
    targetType: "appointment",
    targetId: appt.id,
    afterData: {
      service: service.name,
      staffId,
      start: start.toISOString(),
      source: "online",
      customerId: dbCustomer.id,
    },
  })

  return NextResponse.json({ ok: true, appointment: appt })
}
