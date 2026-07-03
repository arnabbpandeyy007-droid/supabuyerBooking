import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent } from "@/components/ui/card"
import { ReportsToolbar } from "@/components/reports/reports-toolbar"
import { KpiStrip } from "@/components/reports/kpi-strip"
import { ReportsCharts } from "@/components/reports/reports-charts"
import { PeakHoursHeatmap } from "@/components/reports/peak-hours-heatmap"
import { ServicePerformanceTable } from "@/components/reports/service-performance-table"
import { TopCustomersList } from "@/components/reports/top-customers-list"
import { CustomerRetentionChart } from "@/components/reports/customer-retention-chart"
import { FunnelChart } from "@/components/reports/funnel-chart"
import { AiInsights } from "@/components/reports/ai-insights"
import { subDays, startOfDay, format, differenceInCalendarDays } from "date-fns"
import { redirect } from "next/navigation"

const RANGE_PRESETS: Record<string, number> = {
  today: 0,
  "7d": 6,
  "30d": 29,
  "90d": 89,
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    range?: string
    from?: string
    to?: string
    staffId?: string
    serviceId?: string
    locationId?: string
    segment?: string
  }>
}) {
  const { org, role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  const sp = await searchParams
  const now = new Date()

  // Determine date range
  let start: Date, end: Date, rangeLabel: string
  if (sp.range === "custom" && sp.from && sp.to) {
    start = startOfDay(new Date(sp.from))
    end = new Date(sp.to)
    end.setHours(23, 59, 59, 999)
    rangeLabel = `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`
  } else {
    const days = RANGE_PRESETS[sp.range ?? "30d"] ?? 29
    start = subDays(startOfDay(now), days)
    end = now
    rangeLabel = sp.range === "today" ? "Today" : `Last ${days + 1} days`
  }

  // Previous period for comparison
  const periodDays = differenceInCalendarDays(end, start) + 1
  const prevStart = subDays(start, periodDays)
  const prevEnd = subDays(start, 1)
  prevEnd.setHours(23, 59, 59, 999)

  const whereClause = {
    organizationId: org.id,
    startTime: { gte: start, lte: end },
    ...(sp.staffId ? { staffId: sp.staffId } : {}),
    ...(sp.serviceId ? { serviceId: sp.serviceId } : {}),
    ...(sp.locationId ? { locationId: sp.locationId } : {}),
  }

  const prevWhereClause = {
    organizationId: org.id,
    startTime: { gte: prevStart, lte: prevEnd },
    ...(sp.staffId ? { staffId: sp.staffId } : {}),
    ...(sp.serviceId ? { serviceId: sp.serviceId } : {}),
    ...(sp.locationId ? { locationId: sp.locationId } : {}),
  }

  const [appointments, prevAppointments, services, staff, locations] = await Promise.all([
    db.appointment.findMany({
      where: whereClause,
      include: { service: true, staff: true, customer: true },
      orderBy: { startTime: "asc" },
    }),
    db.appointment.findMany({
      where: prevWhereClause,
      select: { id: true, status: true, price: true, total: true, customerId: true, startTime: true },
    }),
    db.service.findMany({ where: { organizationId: org.id } }),
    db.staffProfile.findMany({ where: { organizationId: org.id } }),
    db.location.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" } }),
  ])

  // Compute customer booking history for segment classification
  const customerFirstBooking = new Map<string, Date>()
  const allPriorAppts = await db.appointment.findMany({
    where: { organizationId: org.id, status: { notIn: ["cancelled"] } },
    select: { customerId: true, startTime: true },
    orderBy: { startTime: "asc" },
  })
  for (const a of allPriorAppts) {
    if (!customerFirstBooking.has(a.customerId)) {
      customerFirstBooking.set(a.customerId, a.startTime)
    }
  }

  // Filter based on segment (new vs returning)
  let finalAppointments = appointments
  let finalPrevAppointments = prevAppointments

  if (sp.segment === "new") {
    finalAppointments = appointments.filter(a => {
      const first = customerFirstBooking.get(a.customerId)
      return first && first >= start && first <= end
    })
    finalPrevAppointments = prevAppointments.filter(a => {
      const first = customerFirstBooking.get(a.customerId)
      return first && first >= prevStart && first <= prevEnd
    })
  } else if (sp.segment === "returning") {
    finalAppointments = appointments.filter(a => {
      const first = customerFirstBooking.get(a.customerId)
      return first && first < start
    })
    finalPrevAppointments = prevAppointments.filter(a => {
      const first = customerFirstBooking.get(a.customerId)
      return first && first < prevStart
    })
  }

  // ---------- KPIs (current vs previous) ----------
  const revenue = finalAppointments.filter(a => ["confirmed", "completed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0)
  const prevRevenue = finalPrevAppointments.filter(a => ["confirmed", "completed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0)
  const totalBookings = finalAppointments.filter(a => a.status !== "cancelled").length
  const prevTotalBookings = finalPrevAppointments.filter(a => a.status !== "cancelled").length
  const avgValue = totalBookings > 0 ? revenue / totalBookings : 0
  const prevAvgValue = prevTotalBookings > 0 ? prevRevenue / prevTotalBookings : 0
  const cancelCount = finalAppointments.filter(a => a.status === "cancelled").length
  const prevCancelCount = finalPrevAppointments.filter(a => a.status === "cancelled").length
  const cancelRate = finalAppointments.length > 0 ? (cancelCount / finalAppointments.length) * 100 : 0
  const prevCancelRate = finalPrevAppointments.length > 0 ? (prevCancelCount / finalPrevAppointments.length) * 100 : 0
  const noShowCount = finalAppointments.filter(a => a.status === "no_show").length
  const prevNoShowCount = finalPrevAppointments.filter(a => a.status === "no_show").length
  const noShowRate = finalAppointments.length > 0 ? (noShowCount / finalAppointments.length) * 100 : 0
  const prevNoShowRate = finalPrevAppointments.length > 0 ? (prevNoShowCount / finalPrevAppointments.length) * 100 : 0

  const newCustomersCount = finalAppointments.filter(a => {
    const first = customerFirstBooking.get(a.customerId)
    return first && first >= start && first <= end
  }).length
  const prevNewCustomersCount = finalPrevAppointments.filter(a => {
    const first = customerFirstBooking.get(a.customerId)
    return first && first >= prevStart && first <= prevEnd
  }).length

  function pctChange(curr: number, prev: number): number | null {
    if (prev === 0) return curr > 0 ? 100 : 0
    return ((curr - prev) / prev) * 100
  }

  const kpis = [
    { label: "Total Revenue", value: revenue, format: "currency" as const, change: pctChange(revenue, prevRevenue) },
    { label: "Total Bookings", value: totalBookings, format: "number" as const, change: pctChange(totalBookings, prevTotalBookings) },
    { label: "Avg. Booking Value", value: avgValue, format: "currency" as const, change: pctChange(avgValue, prevAvgValue) },
    { label: "Cancellation Rate", value: cancelRate, format: "percent" as const, change: pctChange(cancelRate, prevCancelRate), invertColor: true },
    { label: "No-Show Rate", value: noShowRate, format: "percent" as const, change: pctChange(noShowRate, prevNoShowRate), invertColor: true },
    { label: "New Customers", value: newCustomersCount, format: "number" as const, change: pctChange(newCustomersCount, prevNewCustomersCount) },
  ]

  // ---------- Service performance table ----------
  const servicePerfMap = new Map<string, { name: string; bookings: number; revenue: number; duration: number; cancelled: number }>()
  for (const a of finalAppointments) {
    const existing = servicePerfMap.get(a.serviceId) ?? { name: a.service.name, bookings: 0, revenue: 0, duration: a.service.durationMin, cancelled: 0 }
    if (a.status === "cancelled") {
      existing.cancelled++
    } else {
      existing.bookings++
      existing.revenue += a.total || a.price
    }
    servicePerfMap.set(a.serviceId, existing)
  }
  const servicePerf = Array.from(servicePerfMap.values()).map(s => ({
    name: s.name,
    bookings: s.bookings,
    revenue: s.revenue,
    avgDuration: s.duration,
    cancellationRate: (s.bookings + s.cancelled) > 0 ? (s.cancelled / (s.bookings + s.cancelled)) * 100 : 0,
  })).sort((a, b) => b.revenue - a.revenue)

  // ---------- Top customers ----------
  const customerSpend = new Map<string, { name: string; email: string; spend: number; visits: number }>()
  for (const a of finalAppointments) {
    if (a.status === "cancelled") continue
    const existing = customerSpend.get(a.customerId) ?? { name: `${a.customer.firstName} ${a.customer.lastName}`, email: a.customer.email, spend: 0, visits: 0 }
    existing.spend += a.total || a.price
    existing.visits++
    customerSpend.set(a.customerId, existing)
  }
  const topCustomers = Array.from(customerSpend.entries())
    .map(([id, data]) => ({ id, ...data }))
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 8)

  // ---------- Peak hours heatmap ----------
  const heatmapData: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 13 }, () => 0))
  for (const a of finalAppointments) {
    if (a.status === "cancelled") continue
    const day = a.startTime.getDay()
    const hour = a.startTime.getHours() - 8 // 8am = index 0
    if (hour >= 0 && hour < 13) {
      heatmapData[day][hour]++
    }
  }

  // ---------- Customer retention ----------
  const retentionData: { date: string; new: number; returning: number }[] = []
  const periodLength = differenceInCalendarDays(end, start) + 1
  const bucketCount = Math.min(periodLength, 30)
  for (let i = bucketCount - 1; i >= 0; i--) {
    const day = subDays(startOfDay(end), i)
    const next = new Date(day)
    next.setDate(day.getDate() + 1)
    const inDay = finalAppointments.filter(a => a.startTime >= day && a.startTime < next && a.status !== "cancelled")
    let newCount = 0, returningCount = 0
    for (const a of inDay) {
      const first = customerFirstBooking.get(a.customerId)
      if (first && first < day) returningCount++
      else newCount++
    }
    retentionData.push({ date: format(day, "yyyy-MM-dd"), new: newCount, returning: returningCount })
  }

  // ---------- Timeseries ----------
  const timeseries = retentionData.map(d => {
    const day = new Date(d.date)
    const next = new Date(day)
    next.setDate(day.getDate() + 1)
    const inDay = finalAppointments.filter(a => a.startTime >= day && a.startTime < next)
    return {
      date: d.date,
      bookings: inDay.filter(a => a.status !== "cancelled").length,
      revenue: inDay.filter(a => ["completed", "confirmed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0),
      cancelled: inDay.filter(a => a.status === "cancelled").length,
    }
  })

  // ---------- Horizontal ranked lists ----------
  const byServiceMap = new Map<string, { name: string; count: number; revenue: number }>()
  for (const a of finalAppointments) {
    if (a.status === "cancelled") continue
    const existing = byServiceMap.get(a.serviceId) ?? { name: a.service.name, count: 0, revenue: 0 }
    existing.count++
    existing.revenue += a.total || a.price
    byServiceMap.set(a.serviceId, existing)
  }
  const byService = Array.from(byServiceMap.values()).sort((a, b) => b.count - a.count)

  const byStaffMap = new Map<string, { name: string; count: number; revenue: number }>()
  for (const a of finalAppointments) {
    if (a.status === "cancelled") continue
    const name = a.staff?.name ?? "Unassigned"
    const existing = byStaffMap.get(a.staffId ?? "unassigned") ?? { name, count: 0, revenue: 0 }
    existing.count++
    existing.revenue += a.total || a.price
    byStaffMap.set(a.staffId ?? "unassigned", existing)
  }
  const byStaff = Array.from(byStaffMap.values()).sort((a, b) => b.count - a.count)

  const statusBreakdownMap = new Map<string, number>()
  for (const a of finalAppointments) {
    statusBreakdownMap.set(a.status, (statusBreakdownMap.get(a.status) ?? 0) + 1)
  }
  const statusBreakdown = Array.from(statusBreakdownMap.entries()).map(([name, value]) => ({
    name: name.replace("_", " "),
    value,
  }))

  const filters = {
    staffId: sp.staffId ?? "",
    serviceId: sp.serviceId ?? "",
    locationId: sp.locationId ?? "",
    segment: sp.segment ?? "",
  }

  const confirmedFunnel = finalAppointments.filter(a => a.status === "confirmed").length
  const completedFunnel = finalAppointments.filter(a => a.status === "completed").length

  return (
    <PageContainer>
      <ReportsToolbar
        currentRange={sp.range ?? "30d"}
        currentFrom={sp.from}
        currentTo={sp.to}
        staff={staff.map(s => ({ id: s.id, name: s.name }))}
        services={services.map(s => ({ id: s.id, name: s.name }))}
        locations={locations.map(l => ({ id: l.id, name: l.name }))}
        filters={filters}
      />
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Reports & Analytics</h1>
        <p className="text-sm text-muted-foreground mt-1">{rangeLabel} · {finalAppointments.length} appointments · vs previous {periodDays} days</p>
      </div>

      {/* KPI strip */}
      <KpiStrip kpis={kpis} currency={org.currency} />

      {/* AI Insights & Funnel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        <div className="lg:col-span-2">
          <AiInsights
            revenue={revenue}
            bookings={totalBookings}
            cancellationRate={cancelRate}
            newCustomers={newCustomersCount}
            prevRevenue={prevRevenue}
          />
        </div>
        <div>
          <FunnelChart
            confirmedCount={confirmedFunnel}
            completedCount={completedFunnel}
          />
        </div>
      </div>

      {/* Charts */}
      <div className="mt-6">
        <ReportsCharts
          timeseries={timeseries}
          byService={byService}
          byStaff={byStaff}
          statusBreakdown={statusBreakdown}
          currency={org.currency}
        />
      </div>

      {/* Heatmap */}
      <div className="mt-4">
        <PeakHoursHeatmap data={heatmapData} />
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <ServicePerformanceTable services={servicePerf} currency={org.currency} />
        <TopCustomersList customers={topCustomers} currency={org.currency} />
      </div>

      {/* Retention */}
      <div className="mt-4">
        <CustomerRetentionChart data={retentionData} />
      </div>
    </PageContainer>
  )
}
