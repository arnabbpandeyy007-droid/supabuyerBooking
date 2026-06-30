import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { CalendarView } from "@/components/calendar/calendar-view"
import { startOfWeek, addDays, endOfWeek, format } from "date-fns"

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>
}) {
  const { org } = await requireOrg()
  const { view, date } = await searchParams
  const currentView = view && ["day", "week", "month"].includes(view) ? view : "week"

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const targetDate = date && !isNaN(Date.parse(date)) ? new Date(date) : today

  // Compute window based on view
  let start: Date, end: Date
  if (currentView === "day") {
    start = new Date(targetDate)
    end = addDays(targetDate, 1)
  } else if (currentView === "week") {
    start = startOfWeek(targetDate, { weekStartsOn: 1 })
    end = endOfWeek(targetDate, { weekStartsOn: 1 })
  } else {
    // month — load whole month + 1 week margin
    start = startOfWeek(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1), { weekStartsOn: 1 })
    end = addDays(start, 42)
  }

  const [appointments, staff] = await Promise.all([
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
  ])

  return (
    <PageContainer>
      <PageHeader title="Calendar" description={`${appointments.length} appointment${appointments.length === 1 ? "" : "s"} in view`} />
      <CalendarView
        appointments={appointments.map((a) => ({
          id: a.id,
          startTime: a.startTime,
          endTime: a.endTime,
          status: a.status,
          service: { name: a.service.name, color: a.service.color, durationMin: a.service.durationMin },
          staff: a.staff ? { id: a.staff.id, name: a.staff.name, color: a.staff.color } : null,
          customer: { firstName: a.customer.firstName, lastName: a.customer.lastName },
        }))}
        staff={staff.map((s) => ({ id: s.id, name: s.name, color: s.color }))}
        initialView={currentView as "day" | "week" | "month"}
        initialDate={targetDate}
      />
    </PageContainer>
  )
}
