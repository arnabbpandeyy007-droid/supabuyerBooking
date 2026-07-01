import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { DashboardKpis } from "@/components/dashboard/dashboard-kpis"
import { UpcomingAppointments } from "@/components/dashboard/upcoming-appointments"
import { RevenueChart } from "@/components/dashboard/revenue-chart"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { CalendarPlus } from "lucide-react"

export default async function DashboardPage() {
  const { org, user, role } = await requireOrg()

  const now = new Date()
  const startOfDay = new Date(now)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - 6) // last 7 days
  startOfWeek.setHours(0, 0, 0, 0)

  const [
    todaysCount,
    upcoming,
    weeklyRevenue,
    weeklyAppts,
    completedThisWeek,
    noShowThisWeek,
  ] = await Promise.all([
    db.appointment.count({
      where: {
        organizationId: org.id,
        startTime: { gte: startOfDay, lte: endOfDay },
        status: { notIn: ["cancelled"] },
      },
    }),
    db.appointment.findMany({
      where: {
        organizationId: org.id,
        startTime: { gte: now },
        status: { in: ["pending", "confirmed"] },
      },
      include: { service: true, staff: true, customer: true },
      orderBy: { startTime: "asc" },
      take: 8,
    }),
    db.appointment.aggregate({
      _sum: { price: true },
      where: {
        organizationId: org.id,
        status: { in: ["completed", "confirmed"] },
        startTime: { gte: startOfWeek, lte: now },
      },
    }),
    db.appointment.count({
      where: {
        organizationId: org.id,
        startTime: { gte: startOfWeek, lte: now },
        status: { notIn: ["cancelled"] },
      },
    }),
    db.appointment.count({
      where: {
        organizationId: org.id,
        status: "completed",
        startTime: { gte: startOfWeek, lte: now },
      },
    }),
    db.appointment.count({
      where: {
        organizationId: org.id,
        status: "no_show",
        startTime: { gte: startOfWeek, lte: now },
      },
    }),
  ])

  // Last 7 days revenue series
  const last7 = await db.appointment.findMany({
    where: {
      organizationId: org.id,
      status: { in: ["completed", "confirmed"] },
      startTime: { gte: startOfWeek, lte: now },
    },
    select: { startTime: true, price: true },
  })
  const series: { date: string; revenue: number; bookings: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    d.setHours(0, 0, 0, 0)
    const next = new Date(d)
    next.setDate(d.getDate() + 1)
    const inDay = last7.filter((a) => a.startTime >= d && a.startTime < next)
    series.push({
      date: d.toISOString().slice(0, 10),
      revenue: inDay.reduce((s, a) => s + a.price, 0),
      bookings: inDay.length,
    })
  }

  const noShowRate = completedThisWeek + noShowThisWeek > 0
    ? Math.round((noShowThisWeek / (completedThisWeek + noShowThisWeek)) * 100)
    : 0

  return (
    <PageContainer>
      <PageHeader
        title={`Welcome, ${user.name?.split(" ")[0] ?? user.email.split("@")[0]}`}
        description={`${org.name} · ${role.toUpperCase()} view`}
        actions={
          <Button asChild>
            <Link href="/appointments/new">
              <CalendarPlus className="h-4 w-4 mr-2" />
              New appointment
            </Link>
          </Button>
        }
      />

      <DashboardKpis
        todaysCount={todaysCount}
        upcomingCount={upcoming.length}
        weeklyRevenue={weeklyRevenue._sum.price ?? 0}
        weeklyBookings={weeklyAppts}
        noShowRate={noShowRate}
        currency={org.currency}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Revenue · last 7 days</CardTitle>
          </CardHeader>
          <CardContent>
            <RevenueChart data={series} currency={org.currency} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Upcoming appointments</CardTitle>
          </CardHeader>
          <CardContent>
            <UpcomingAppointments appointments={upcoming} />
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}
