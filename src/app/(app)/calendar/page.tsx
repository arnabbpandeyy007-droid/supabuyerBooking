import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { CalendarToolbar } from "@/components/calendar/calendar-toolbar"
import { CalendarLeftSidebar } from "@/components/calendar/calendar-left-sidebar"
import { CalendarWeekGrid } from "@/components/calendar/calendar-week-grid"
import { CalendarMonthView } from "@/components/calendar/calendar-month-view"
import { CalendarStaffView } from "@/components/calendar/calendar-staff-view"
import { CalendarDayView } from "@/components/calendar/calendar-day-view"
import { startOfWeek, addDays, endOfWeek, format, startOfDay, endOfDay } from "date-fns"
import { Card, CardContent } from "@/components/ui/card"
import { CalendarX, Zap, Share2, BarChart3 } from "lucide-react"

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
    start = startOfDay(targetDate)
    end = endOfDay(targetDate)
  } else if (currentView === "week") {
    start = startOfWeek(targetDate, { weekStartsOn: 1 })
    end = endOfWeek(targetDate, { weekStartsOn: 1 })
  } else {
    start = startOfWeek(new Date(targetDate.getFullYear(), targetDate.getMonth(), 1), { weekStartsOn: 0 })
    end = addDays(start, 42)
  }

  const [appointments, staff, services, customers, workingHours, locations] = await Promise.all([
    db.appointment.findMany({
      where: {
        organizationId: org.id,
        startTime: { gte: start, lt: end },
        status: sp.status ? (sp.status as any) : { notIn: ["cancelled"] },
        ...(sp.staffId ? { staffId: sp.staffId } : {}),
        ...(sp.serviceId ? { serviceId: sp.serviceId } : {}),
        ...(sp.paymentStatus ? { paymentStatus: sp.paymentStatus } : {}),
        ...(sp.locationId ? { locationId: sp.locationId } : {}),
      },
      include: { service: true, staff: true, customer: true },
      orderBy: { startTime: "asc" },
    }),
    db.staffProfile.findMany({
      where: { organizationId: org.id, isActive: true },
      include: { services: true },
      orderBy: { name: "asc" }
    }),
    db.service.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" } }),
    db.customer.findMany({ where: { organizationId: org.id }, orderBy: { firstName: "asc" } }),
    db.workingHours.findMany({ where: { organizationId: org.id } }),
    db.location.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" } }),
  ])

  // Search filter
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

  // Prior appointments for first-time/no-show flags
  const customerIds = Array.from(new Set(filteredAppts.map((a) => a.customerId)))
  const priorApptsByCustomer = new Map<string, { count: number; noShowCount: number }>()
  if (customerIds.length > 0) {
    const priorAppts = await db.appointment.findMany({
      where: { organizationId: org.id, customerId: { in: customerIds }, startTime: { lt: start } },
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

  const headerLabel = currentView === "day"
    ? format(targetDate, "EEEE, MMMM d, yyyy")
    : currentView === "week"
    ? `${format(startOfWeek(targetDate, { weekStartsOn: 1 }), "MMM d")} - ${format(endOfWeek(targetDate, { weekStartsOn: 1 }), "MMM d, yyyy")}`
    : format(targetDate, "MMMM yyyy")

  const sidebarAppts = mappedAppts.map(a => ({
    id: a.id,
    startTime: a.startTime,
    endTime: a.endTime,
    status: a.status,
    price: 0,
    total: a.total ?? 0,
    paymentStatus: a.paymentStatus ?? "pay_later",
    service: a.service,
    customer: a.customer,
    staff: a.staff,
  }))

  const filters = {
    staffId: sp.staffId ?? "",
    serviceId: sp.serviceId ?? "",
    status: sp.status ?? "",
    paymentStatus: sp.paymentStatus ?? "",
    locationId: sp.locationId ?? "",
  }

  const hasFilters = sp.q || sp.staffId || sp.serviceId || sp.status || sp.paymentStatus || sp.locationId

  const toolbarStaff = staff.map(s => ({
    id: s.id,
    name: s.name,
    services: s.services.map(x => ({ serviceId: x.serviceId }))
  }))

  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col overflow-hidden md:h-[calc(100vh-4rem)]">
      <CalendarToolbar
        currentView={currentView as "day" | "week" | "month" | "agenda"}
        currentDate={targetDate}
        headerLabel={headerLabel}
        staff={toolbarStaff}
        services={services.map(s => ({ id: s.id, name: s.name, durationMin: s.durationMin }))}
        filters={filters}
        search={sp.q ?? ""}
        customers={customers.map(c => ({ id: c.id, firstName: c.firstName, lastName: c.lastName, email: c.email }))}
        organizationId={org.id}
        locations={locations.map(l => ({ id: l.id, name: l.name }))}
      />

      <div className="flex flex-1 min-h-0">
        {/* Left sidebar with mini calendar and Up Next */}
        <CalendarLeftSidebar
          appointments={sidebarAppts}
          currentDate={targetDate}
        />

        {/* Main calendar area */}
        <div className="flex-1 min-w-0 overflow-y-auto scrollbar-premium">
          {/* Empty state: filters active, no results */}
          {mappedAppts.length === 0 && hasFilters ? (
            <div className="p-6">
              <Card>
                <CardContent className="py-16 text-center">
                  <CalendarX className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                  <h3 className="font-medium text-lg mb-1">No appointments match your filters</h3>
                  <p className="text-sm text-muted-foreground">Try adjusting or clearing your filters.</p>
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* Month view with empty state + bottom widgets */}
          {currentView === "month" && (
            <div className="p-4">
              <CalendarMonthView
                appointments={mappedAppts}
                services={services.map(s => ({ id: s.id, name: s.name, color: s.color }))}
                initialDate={targetDate}
                currentDate={targetDate}
              />
              {/* Bottom widget cards (from design screen 1) */}
              {mappedAppts.length === 0 && !hasFilters && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <WidgetCard icon={Zap} title="Quick Setup" description="Sync your Google Calendar in 2 mins." color="bg-amber-100 text-amber-700" />
                  <WidgetCard icon={Share2} title="Share Link" description="Let clients book directly with you." color="bg-indigo-100 text-indigo-700" />
                  <WidgetCard icon={BarChart3} title="Booking Analytics" description="Track your growth over time." color="bg-primary/10 text-primary" />
                </div>
              )}
            </div>
          )}

          {/* Week view time grid */}
          {currentView === "week" && (
            <CalendarWeekGrid
              appointments={mappedAppts}
              currentDate={targetDate}
              workingHours={workingHours}
              showAvailability={sp.showAvailability === "true"}
            />
          )}

          {/* Day view */}
          {currentView === "day" && (
            <CalendarDayView
              appointments={mappedAppts}
              currentDate={targetDate}
              timezone={org.timezone}
              workingHours={workingHours}
              showAvailability={sp.showAvailability === "true"}
            />
          )}

          {/* Staff/Agenda view */}
          {currentView === "agenda" && (
            <CalendarStaffView
              appointments={mappedAppts}
              staff={mappedStaff}
              currentDate={targetDate}
              currency={org.currency}
              workingHours={workingHours}
              showAvailability={sp.showAvailability === "true"}
            />
          )}
        </div>
      </div>
    </div>
  )
}

function WidgetCard({ icon: Icon, title, description, color }: { icon: typeof Zap; title: string; description: string; color: string }) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-5 flex items-center gap-4">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-bold text-sm">{title}</h4>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </CardContent>
    </Card>
  )
}
