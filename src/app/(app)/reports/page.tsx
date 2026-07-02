import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ReportsToolbar } from "@/components/reports/reports-toolbar"
import { KpiStrip } from "@/components/reports/kpi-strip"
import { ReportsCharts } from "@/components/reports/reports-charts"
import { PeakHoursHeatmap } from "@/components/reports/peak-hours-heatmap"
import { ServicePerformanceTable } from "@/components/reports/service-performance-table"
import { TopCustomersList } from "@/components/reports/top-customers-list"
import { CustomerRetentionChart } from "@/components/reports/customer-retention-chart"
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
  searchParams: Promise<{ range?: string; from?: string; to?: string }>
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

  const [appointments, prevAppointments, byServiceRaw, byStaffRaw, statusBreakdown, prevStatusBreakdown] = await Promise.all([
    db.appointment.findMany({
      where: { organizationId: org.id, startTime: { gte: start, lte: end } },
      include: { service: true, staff: true, customer: true },
      orderBy: { startTime: "asc" },
    }),
    db.appointment.findMany({
      where: { organizationId: org.id, startTime: { gte: prevStart, lte: prevEnd } },
      select: { id: true, status: true, price: true, total: true, customerId: true, startTime: true },
    }),
    db.appointment.groupBy({
      by: ["serviceId"],
      where: { organizationId: org.id, startTime: { gte: start, lte: end }, status: { notIn: ["cancelled"] } },
      _count: true,
      _sum: { price: true, total: true },
    }),
    db.appointment.groupBy({
      by: ["staffId"],
      where: { organizationId: org.id, startTime: { gte: start, lte: end }, status: { notIn: ["cancelled"] }, staffId: { not: null } },
      _count: true,
      _sum: { price: true, total: true },
    }),
    db.appointment.groupBy({
      by: ["status"],
      where: { organizationId: org.id, startTime: { gte: start, lte: end } },
      _count: true,
    }),
    db.appointment.groupBy({
      by: ["status"],
      where: { organizationId: org.id, startTime: { gte: prevStart, lte: prevEnd } },
      _count: true,
    }),
  ])

  const services = await db.service.findMany({ where: { organizationId: org.id } })
  const staff = await db.staffProfile.findMany({ where: { organizationId: org.id } })

  // ---------- KPIs (current vs previous) ----------
  const revenue = appointments.filter(a => ["confirmed", "completed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0)
  const prevRevenue = prevAppointments.filter(a => ["confirmed", "completed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0)
  const totalBookings = appointments.filter(a => a.status !== "cancelled").length
  const prevTotalBookings = prevAppointments.filter(a => a.status !== "cancelled").length
  const avgValue = totalBookings > 0 ? revenue / totalBookings : 0
  const prevAvgValue = prevTotalBookings > 0 ? prevRevenue / prevTotalBookings : 0
  const cancelCount = appointments.filter(a => a.status === "cancelled").length
  const prevCancelCount = prevAppointments.filter(a => a.status === "cancelled").length
  const cancelRate = appointments.length > 0 ? (cancelCount / appointments.length) * 100 : 0
  const prevCancelRate = prevAppointments.length > 0 ? (prevCancelCount / prevAppointments.length) * 100 : 0
  const noShowCount = appointments.filter(a => a.status === "no_show").length
  const prevNoShowCount = prevAppointments.filter(a => a.status === "no_show").length
  const noShowRate = appointments.length > 0 ? (noShowCount / appointments.length) * 100 : 0
  const prevNoShowRate = prevAppointments.length > 0 ? (prevNoShowCount / prevAppointments.length) * 100 : 0

  // New customers (first booking in this period)
  const customerFirstBooking = new Map<string, Date>()
  for (const a of [...prevAppointments, ...appointments].sort((a, b) => a.startTime.getTime() - b.startTime.getTime())) {
    if (!customerFirstBooking.has(a.customerId)) {
      customerFirstBooking.set(a.customerId, a.startTime)
    }
  }
  const newCustomers = appointments.filter(a => {
    const first = customerFirstBooking.get(a.customerId)
    return first && first >= start && first <= end
  }).length
  const prevNewCustomers = prevAppointments.filter(a => {
    const first = customerFirstBooking.get(a.customerId)
    return first && first >= prevStart && first <= prevEnd
  }).length

  function pctChange(curr: number, prev: number): number | null {
    if (prev === 0) return curr > 0 ? 100 : 0
    return ((curr - prev) / prev) * 100
  }

  const kpis: { label: string; value: number; format: "currency" | "number" | "percent"; change: number | null; invertColor?: boolean }[] = [
    { label: "Total Revenue", value: revenue, format: "currency", change: pctChange(revenue, prevRevenue) },
    { label: "Total Bookings", value: totalBookings, format: "number", change: pctChange(totalBookings, prevTotalBookings) },
    { label: "Avg. Booking Value", value: avgValue, format: "currency", change: pctChange(avgValue, prevAvgValue) },
    { label: "Cancellation Rate", value: cancelRate, format: "percent", change: pctChange(cancelRate, prevCancelRate), invertColor: true },
    { label: "No-Show Rate", value: noShowRate, format: "percent", change: pctChange(noShowRate, prevNoShowRate), invertColor: true },
    { label: "New Customers", value: newCustomers, format: "number", change: pctChange(newCustomers, prevNewCustomers) },
  ]

  // ---------- Service performance table ----------
  const servicePerf = byServiceRaw.map((b) => {
    const svc = services.find((s) => s.id === b.serviceId)
    const svcAppts = appointments.filter(a => a.serviceId === b.serviceId)
    const cancelCount = svcAppts.filter(a => a.status === "cancelled").length
    return {
      name: svc?.name ?? "Unknown",
      bookings: b._count,
      revenue: (b._sum.total ?? 0) > 0 ? b._sum.total! : (b._sum.price ?? 0),
      avgDuration: svc?.durationMin ?? 0,
      cancellationRate: svcAppts.length > 0 ? (cancelCount / svcAppts.length) * 100 : 0,
    }
  }).sort((a, b) => b.revenue - a.revenue)

  // ---------- Top customers by lifetime value ----------
  const customerSpend = new Map<string, { name: string; email: string; spend: number; visits: number }>()
  for (const a of appointments) {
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

  // ---------- Peak hours heatmap data ----------
  const heatmapData: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 13 }, () => 0))
  for (const a of appointments) {
    if (a.status === "cancelled") continue
    const day = a.startTime.getDay()
    const hour = a.startTime.getHours() - 8 // 8am = index 0
    if (hour >= 0 && hour < 13) {
      heatmapData[day][hour]++
    }
  }

  // ---------- Customer retention (new vs returning per day) ----------
  const retentionData: { date: string; new: number; returning: number }[] = []
  const periodLength = differenceInCalendarDays(end, start) + 1
  const bucketCount = Math.min(periodLength, 30)
  for (let i = bucketCount - 1; i >= 0; i--) {
    const day = subDays(startOfDay(end), i)
    const next = new Date(day)
    next.setDate(day.getDate() + 1)
    const inDay = appointments.filter(a => a.startTime >= day && a.startTime < next && a.status !== "cancelled")
    let newCount = 0, returningCount = 0
    for (const a of inDay) {
      const first = customerFirstBooking.get(a.customerId)
      if (first && first < day) returningCount++
      else newCount++
    }
    retentionData.push({ date: format(day, "yyyy-MM-dd"), new: newCount, returning: returningCount })
  }

  // ---------- Timeseries (existing, keep for trend chart) ----------
  const timeseries = retentionData.map(d => {
    const day = new Date(d.date)
    const next = new Date(day)
    next.setDate(day.getDate() + 1)
    const inDay = appointments.filter(a => a.startTime >= day && a.startTime < next)
    return {
      date: d.date,
      bookings: inDay.filter(a => a.status !== "cancelled").length,
      revenue: inDay.filter(a => ["completed", "confirmed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0),
      cancelled: inDay.filter(a => a.status === "cancelled").length,
    }
  })

  const byService = byServiceRaw.map((b) => ({
    name: services.find((s) => s.id === b.serviceId)?.name ?? "Unknown",
    count: b._count,
    revenue: (b._sum.total ?? 0) > 0 ? b._sum.total! : (b._sum.price ?? 0),
  })).sort((a, b) => b.count - a.count)

  const byStaff = byStaffRaw.map((b) => ({
    name: staff.find((s) => s.id === b.staffId)?.name ?? "Unassigned",
    count: b._count,
    revenue: (b._sum.total ?? 0) > 0 ? b._sum.total! : (b._sum.price ?? 0),
  })).sort((a, b) => b.count - a.count)

  return (
    <PageContainer>
      <ReportsToolbar
        currentRange={sp.range ?? "30d"}
        currentFrom={sp.from}
        currentTo={sp.to}
      />
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">Reports & Analytics</h1>
        <p className="text-sm text-muted-foreground mt-1">{rangeLabel} · {appointments.length} appointments · vs previous {periodDays} days</p>
      </div>

      {/* KPI strip */}
      <KpiStrip kpis={kpis} currency={org.currency} />

      {/* Existing charts (trend, status, by-service, by-staff) */}
      <div className="mt-6">
        <ReportsCharts
          timeseries={timeseries}
          byService={byService}
          byStaff={byStaff}
          statusBreakdown={statusBreakdown.map((s) => ({ name: s.status.replace("_", " "), value: s._count }))}
          currency={org.currency}
        />
      </div>

      {/* Peak hours heatmap */}
      <div className="mt-4">
        <PeakHoursHeatmap data={heatmapData} />
      </div>

      {/* Service performance table + Top customers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <ServicePerformanceTable services={servicePerf} currency={org.currency} />
        <TopCustomersList customers={topCustomers} currency={org.currency} />
      </div>

      {/* Customer retention chart */}
      <div className="mt-4">
        <CustomerRetentionChart data={retentionData} />
      </div>
    </PageContainer>
  )
}
