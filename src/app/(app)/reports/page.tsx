import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ReportsCharts } from "@/components/reports/reports-charts"
import { subDays, startOfDay, format } from "date-fns"
import { redirect } from "next/navigation"

export default async function ReportsPage() {
  const { org, role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  const now = new Date()
  const start = subDays(startOfDay(now), 29) // last 30 days

  const [appointments, byServiceRaw, byStaffRaw] = await Promise.all([
    db.appointment.findMany({
      where: { organizationId: org.id, startTime: { gte: start, lte: now } },
      include: { service: true, staff: true },
      orderBy: { startTime: "asc" },
    }),
    db.appointment.groupBy({
      by: ["serviceId"],
      where: { organizationId: org.id, startTime: { gte: start, lte: now }, status: { notIn: ["cancelled"] } },
      _count: true,
      _sum: { price: true },
    }),
    db.appointment.groupBy({
      by: ["staffId"],
      where: { organizationId: org.id, startTime: { gte: start, lte: now }, status: { notIn: ["cancelled"] }, staffId: { not: null } },
      _count: true,
      _sum: { price: true },
    }),
  ])

  const services = await db.service.findMany({ where: { organizationId: org.id } })
  const staff = await db.staffProfile.findMany({ where: { organizationId: org.id } })

  const byService = byServiceRaw.map((b) => ({
    name: services.find((s) => s.id === b.serviceId)?.name ?? "Unknown",
    count: b._count,
    revenue: b._sum.price ?? 0,
  })).sort((a, b) => b.count - a.count)

  const byStaff = byStaffRaw.map((b) => ({
    name: staff.find((s) => s.id === b.staffId)?.name ?? "Unassigned",
    count: b._count,
    revenue: b._sum.price ?? 0,
  })).sort((a, b) => b.count - a.count)

  // Build 30-day timeseries
  const timeseries: { date: string; bookings: number; revenue: number; cancelled: number }[] = []
  for (let i = 29; i >= 0; i--) {
    const day = subDays(startOfDay(now), i)
    const next = new Date(day)
    next.setDate(day.getDate() + 1)
    const inDay = appointments.filter((a) => a.startTime >= day && a.startTime < next)
    timeseries.push({
      date: format(day, "yyyy-MM-dd"),
      bookings: inDay.filter((a) => a.status !== "cancelled").length,
      revenue: inDay.filter((a) => ["completed", "confirmed"].includes(a.status)).reduce((s, a) => s + a.price, 0),
      cancelled: inDay.filter((a) => a.status === "cancelled").length,
    })
  }

  const statusBreakdown = await db.appointment.groupBy({
    by: ["status"],
    where: { organizationId: org.id, startTime: { gte: start, lte: now } },
    _count: true,
  })

  return (
    <PageContainer>
      <PageHeader title="Reports" description={`Last 30 days · ${appointments.length} appointments`} />
      <ReportsCharts
        timeseries={timeseries}
        byService={byService}
        byStaff={byStaff}
        statusBreakdown={statusBreakdown.map((s) => ({ name: s.status.replace("_", " "), value: s._count }))}
        currency={org.currency}
      />
    </PageContainer>
  )
}
