import { requireOrg, writeAuditLog } from "@/lib/tenant"
import { db } from "@/lib/db"
import { NextResponse } from "next/server"
import { auth } from "@/lib/auth"

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const { org } = await requireOrg()

  try {
    const body = await req.json()
    const { startTime, endTime, staffId } = body

    const existing = await db.appointment.findFirst({
      where: { id, organizationId: org.id },
    })
    if (!existing) return NextResponse.json({ error: "Appointment not found" }, { status: 404 })

    const updated = await db.appointment.update({
      where: { id },
      data: {
        ...(startTime ? { startTime: new Date(startTime) } : {}),
        ...(endTime ? { endTime: new Date(endTime) } : {}),
        ...(staffId !== undefined ? { staffId: staffId === "all" || !staffId ? null : staffId } : {}),
      },
    })

    await writeAuditLog({
      organizationId: org.id,
      actorEmail: session.user.email!,
      action: "reschedule_appointment",
      targetType: "appointment",
      targetId: id,
    })

    return NextResponse.json({ success: true, appointment: updated })
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to reschedule appointment" }, { status: 500 })
  }
}
