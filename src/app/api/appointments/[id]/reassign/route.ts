import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"
import { isSlotBookable } from "@/lib/availability"

const schema = z.object({
  newStaffId: z.string().min(1, "New staff member is required"),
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
    include: { service: true, staff: true },
  })
  if (!appt) return NextResponse.json({ error: "Appointment not found" }, { status: 404 })
  if (appt.status === "cancelled") return NextResponse.json({ error: "Cannot reassign a cancelled appointment" }, { status: 400 })
  if (appt.staffId === parsed.data.newStaffId) return NextResponse.json({ error: "Already assigned to this staff member" }, { status: 400 })

  // Verify new staff can deliver this service
  const newStaff = await db.staffProfile.findFirst({
    where: { id: parsed.data.newStaffId, organizationId: org.id, isActive: true },
  })
  if (!newStaff) return NextResponse.json({ error: "Staff member not found or inactive" }, { status: 404 })

  const staffService = await db.staffService.findUnique({
    where: { staffId_serviceId: { staffId: parsed.data.newStaffId, serviceId: appt.serviceId } },
  })
  if (!staffService) return NextResponse.json({ error: `${newStaff.name} is not trained for ${appt.service.name}` }, { status: 400 })

  // Check the new staff is available at this time (no conflicts)
  const bookable = await isSlotBookable({
    organizationId: org.id,
    serviceId: appt.serviceId,
    staffId: parsed.data.newStaffId,
    startTime: appt.startTime,
    endTime: appt.endTime,
  })
  if (!bookable.ok) {
    return NextResponse.json({ error: `Cannot reassign: ${bookable.reason}` }, { status: 409 })
  }

  const oldStaffName = appt.staff?.name ?? "Unassigned"
  const updated = await db.appointment.update({
    where: { id },
    data: { staffId: parsed.data.newStaffId },
    include: { staff: true },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "appointment.reassign",
    targetType: "appointment",
    targetId: id,
    beforeData: { staffId: appt.staffId, staffName: oldStaffName },
    afterData: { staffId: parsed.data.newStaffId, staffName: newStaff.name },
  })

  return NextResponse.json({ ok: true, newStaffName: newStaff.name })
}
