import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { CalendarView } from "@/components/calendar/calendar-view"
import { MultiStaffAgendaView } from "@/components/calendar/multi-staff-agenda-view"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Printer } from "lucide-react"
import { startOfWeek, addDays, endOfWeek, format } from "date-fns"

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>
}) {
  const { org } = await requireOrg()
  const { view, date } = await searchParams
  const currentView = view && ["day", "week", "month", "agenda"].includes(view) ? view : "week"

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const targetDate = date && !isNaN(Date.parse(date)) ? new Date(date) : today

  // Compute window based on view
  let start: Date, end: Date
  if (currentView === "day" || currentView === "agenda") {
    start = new Date(targetDate)
    end = addDays(targetDate, 1)
  } else if (currentView === "week") {
    start = startOfWeek(targetDate, { weekStartsOn: 1 })
    end = endOfWeek(targetDate, { weekStartsOn: 1 })
  } else {
    start = startOfWeek(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1), { weekStartsOn: 1 })
    end = addDays(start, 42)
  }

  const [appointments, staff, services] = await Promise.all([
    db.appointment.findMany({
      where: {
        organizationId: org.id,
        startTime: { gte: start, lt: end },
        status: { notIn: ["cancelled"] },
      },
      include: { service: true, staff: true, customer: true },
      orderBy: { startTime: "asc" },
    }),
    db.staffProfile.findMany({ where: { organizationId: org.id, isActive: true }, orderBy: { name: "asc" } }),
    db.service.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" } }),
  ])

  // For each appointment, check if the customer has prior appointments (first-time vs returning)
  // and if they have any past no-shows (no-show risk flag)
  const customerIds = Array.from(new Set(appointments.map((a) => a.customerId)))
  const priorApptsByCustomer = new Map<string, { count: number; noShowCount: number }>()
  if (customerIds.length > 0) {
    const priorAppts = await db.appointment.findMany({
      where: {
        organizationId: org.id,
        customerId: { in: customerIds },
        startTime: { lt: start },
      },
      select: { customerId: true, status: true },
    })
    for (const p of priorAppts) {
      const existing = priorApptsByCustomer.get(p.customerId) ?? { count: 0, noShowCount: 0 }
      existing.count++
      if (p.status === "no_show") existing.noShowCount++
      priorApptsByCustomer.set(p.customerId, existing)
    }
  }

  const mappedAppts = appointments.map((a) => {
    const prior = priorApptsByCustomer.get(a.customerId)
    return {
      id: a.id,
      startTime: a.startTime,
      endTime: a.endTime,
      status: a.status,
      service: { name: a.service.name, color: a.service.color, durationMin: a.service.durationMin },
      staff: a.staff ? { id: a.staff.id, name: a.staff.name, color: a.staff.color } : null,
      customer: { firstName: a.customer.firstName, lastName: a.customer.lastName, email: a.customer.email, phone: a.customer.phone },
      isFirstTime: !prior || prior.count === 0,
      customerNoShowCount: prior?.noShowCount ?? 0,
    }
  })
  const mappedStaff = staff.map((s) => ({ id: s.id, name: s.name, color: s.color }))

  return (
    <PageContainer>
      <PageHeader
        title="Calendar"
        description={`${appointments.length} appointment${appointments.length === 1 ? "" : "s"} in view`}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href={`/schedule-print?date=${format(targetDate, "yyyy-MM-dd")}`} target="_blank">
              <Printer className="w-4 h-4 mr-1" />Print day
            </Link>
          </Button>
        }
      />
      {currentView === "agenda" ? (
        <MultiStaffAgendaView
          appointments={mappedAppts}
          staff={mappedStaff}
          day={targetDate}
        />
      ) : (
        <CalendarView
          appointments={mappedAppts}
          staff={mappedStaff}
          services={services.map((s) => ({ id: s.id, name: s.name, color: s.color }))}
          initialView={currentView as "day" | "week" | "month"}
          initialDate={targetDate}
        />
      )}
    </PageContainer>
  )
}
