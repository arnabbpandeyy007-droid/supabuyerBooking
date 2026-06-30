import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"
import { isSlotBookable } from "@/lib/availability"

const schema = z.object({
  newStartTime: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid start time"),
  newStaffId: z.string().optional(), // if provided, reassign to this staff
  notifyCustomer: z.boolean().default(false),
})

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { user, org } = await requireOrg()

  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })
  }

  const appt = await db.appointment.findFirst({
    where: { id, organizationId: org.id },
    include: { service: true, staff: true, customer: true },
  })
  if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 })
  if (appt.status === "cancelled") return NextResponse.json({ error: "Cannot reschedule a cancelled appointment" }, { status: 400 })

  const newStart = new Date(parsed.data.newStartTime)
  const newEnd = new Date(newStart.getTime() + appt.service.durationMin * 60_000)
  const targetStaffId = parsed.data.newStaffId ?? appt.staffId

  if (!targetStaffId) {
    return NextResponse.json({ error: "No staff assigned — cannot reschedule" }, { status: 400 })
  }

  // If staff changed, verify the new staff can deliver this service
  if (parsed.data.newStaffId && parsed.data.newStaffId !== appt.staffId) {
    const newStaff = await db.staffProfile.findFirst({
      where: { id: parsed.data.newStaffId, organizationId: org.id, isActive: true },
    })
    if (!newStaff) return NextResponse.json({ error: "Staff member not found or inactive" }, { status: 404 })

    const staffService = await db.staffService.findUnique({
      where: { staffId_serviceId: { staffId: parsed.data.newStaffId, serviceId: appt.serviceId } },
    })
    if (!staffService) {
      return NextResponse.json({ error: `${newStaff.name} is not trained for ${appt.service.name}` }, { status: 400 })
    }
  }

  // Server-side re-validation of the same rules checked client-side.
  // This is the actual integrity boundary — client checks are for UX only.
  const bookable = await isSlotBookable({
    organizationId: org.id,
    serviceId: appt.serviceId,
    staffId: targetStaffId,
    startTime: newStart,
    endTime: newEnd,
    excludeAppointmentId: id,
  })
  if (!bookable.ok) {
    return NextResponse.json({ error: bookable.reason ?? "Slot not bookable" }, { status: 409 })
  }

  const beforeState = {
    startTime: appt.startTime,
    endTime: appt.endTime,
    staffId: appt.staffId,
    staffName: appt.staff?.name,
  }

  const updated = await db.appointment.update({
    where: { id },
    data: {
      startTime: newStart,
      endTime: newEnd,
      staffId: targetStaffId,
    },
    include: { staff: true },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.reschedule",
    targetType: "appointment",
    targetId: id,
    beforeData: beforeState,
    afterData: {
      startTime: newStart,
      endTime: newEnd,
      staffId: targetStaffId,
      staffName: updated.staff?.name,
      notifyCustomer: parsed.data.notifyCustomer,
    },
  })

  // If notifyCustomer is true, we would queue a notification here.
  // For now, just log it — the notification system will be wired in Phase 3.
  if (parsed.data.notifyCustomer) {
    console.log(`[notifications] Reschedule notification queued for ${appt.customer.email} (appointment ${id})`)
  }

  return NextResponse.json({
    ok: true,
    appointment: {
      id: updated.id,
      startTime: updated.startTime,
      endTime: updated.endTime,
      staffId: updated.staffId,
      staffName: updated.staff?.name,
    },
  })
}
