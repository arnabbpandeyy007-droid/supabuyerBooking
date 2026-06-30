import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { CalendarView } from "@/components/calendar/calendar-view"
import { MultiStaffAgendaView } from "@/components/calendar/multi-staff-agenda-view"
import { CalendarToolbar } from "@/components/calendar/calendar-toolbar"
import { CalendarRightSidebar } from "@/components/calendar/calendar-right-sidebar"
import { startOfWeek, addDays, endOfWeek, format, isSameDay } from "date-fns"
import { Card, CardContent } from "@/components/ui/card"
import { CalendarX } from "lucide-react"

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string; staffId?: string; serviceId?: string; status?: string; paymentStatus?: string; q?: string }>
}) {
  const { org } = await requireOrg()
  const sp = await searchParams
  const currentView = sp.view && ["day", "week", "month", "agenda"].includes(sp.view) ? sp.view : "week"

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const targetDate = sp.date && !isNaN(Date.parse(sp.date)) ? new Date(sp.date) : today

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
        ...(sp.staffId ? { staffId: sp.staffId } : {}),
        ...(sp.serviceId ? { serviceId: sp.serviceId } : {}),
        ...(sp.status ? { status: sp.status } : {}),
        ...(sp.paymentStatus ? { paymentStatus: sp.paymentStatus } : {}),
      },
      include: { service: true, staff: true, customer: true },
      orderBy: { startTime: "asc" },
    }),
    db.staffProfile.findMany({ where: { organizationId: org.id, isActive: true }, orderBy: { name: "asc" } }),
    db.service.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" } }),
  ])

  // Search filter (client-side, applied on top of DB filters)
  let filteredAppts = appointments
  if (sp.q) {
    const q = sp.q.toLowerCase()
    filteredAppts = appointments.filter(a =>
      a.service.name.toLowerCase().includes(q) ||
      a.customer.firstName.toLowerCase().includes(q) ||
      a.customer.lastName.toLowerCase().includes(q) ||
      a.customer.email.toLowerCase().includes(q) ||
      (a.staff?.name ?? "").toLowerCase().includes(q)
    )
  }

  // Compute prior appointments for first-time/no-show flags
  const customerIds = Array.from(new Set(filteredAppts.map((a) => a.customerId)))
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

  const mappedAppts = filteredAppts.map((a) => {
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
      paymentStatus: a.paymentStatus,
      total: a.total,
      staffId: a.staffId,
    }
  })
  const mappedStaff = staff.map((s) => ({ id: s.id, name: s.name, color: s.color }))

  // Header label
  const headerLabel = currentView === "day"
    ? format(targetDate, "EEEE, MMMM d, yyyy")
    : currentView === "week"
    ? `${format(startOfWeek(targetDate, { weekStartsOn: 1 }), "MMM d")} – ${format(endOfWeek(targetDate, { weekStartsOn: 1 }), "MMM d, yyyy")}`
    : format(targetDate, "MMMM yyyy")

  // Sidebar stats use the filtered appointments
  const sidebarAppts = mappedAppts.map(a => ({
    id: a.id,
    startTime: a.startTime,
    endTime: a.endTime,
    status: a.status,
    price: a.service.color ? 0 : 0, // not used
    total: a.total ?? 0,
    paymentStatus: a.paymentStatus ?? "pay_later",
  }))

  const filters = {
    staffId: sp.staffId ?? "",
    serviceId: sp.serviceId ?? "",
    status: sp.status ?? "",
    paymentStatus: sp.paymentStatus ?? "",
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      <CalendarToolbar
        currentView={currentView as "day" | "week" | "month" | "agenda"}
        currentDate={targetDate}
        headerLabel={headerLabel}
        staff={staff.map(s => ({ id: s.id, name: s.name }))}
        services={services.map(s => ({ id: s.id, name: s.name }))}
        filters={filters}
        search={sp.q ?? ""}
      />

      <div className="flex flex-1 min-h-0">
        {/* Main calendar area */}
        <div className="flex-1 min-w-0 overflow-y-auto scrollbar-premium p-4">
          {mappedAppts.length === 0 && (sp.q || sp.staffId || sp.serviceId || sp.status || sp.paymentStatus) ? (
            <Card>
              <CardContent className="py-16 text-center">
                <CalendarX className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="font-medium text-lg mb-1">No appointments match your filters</h3>
                <p className="text-sm text-muted-foreground">Try adjusting or clearing your filters.</p>
              </CardContent>
            </Card>
          ) : null}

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
        </div>

        {/* Right sidebar */}
        <CalendarRightSidebar
          appointments={sidebarAppts}
          currentDate={targetDate}
          view={currentView}
        />
      </div>
    </div>
  )
}
