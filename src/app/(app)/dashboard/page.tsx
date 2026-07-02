import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { DashboardKpis } from "@/components/dashboard/dashboard-kpis"
import { RevenueChart } from "@/components/dashboard/revenue-chart"
import { UpcomingAppointments } from "@/components/dashboard/upcoming-appointments"
import Link from "next/link"
import { format, isToday, isTomorrow, parseISO } from "date-fns"
import {
  CalendarPlus, UserPlus, Scissors, UserCog, BarChart3, Calendar,
  CheckCircle2, XCircle, AlertTriangle, Clock, TrendingUp, TrendingDown,
  DollarSign, Users, Zap, ChevronRight, Activity
} from "lucide-react"
import { cn } from "@/lib/utils"

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount) } catch { return `₹${amount}` }
}

const STATUS_TONES: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  completed: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  cancelled: "bg-muted text-muted-foreground",
  no_show: "bg-red-500/10 text-red-700 dark:text-red-400",
}

export default async function DashboardPage() {
  const { org, user, role } = await requireOrg()

  const now = new Date()
  const startOfDay = new Date(now)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - 6)
  startOfWeek.setHours(0, 0, 0, 0)

  // Parallel queries for all dashboard data
  const [
    todaysCount, upcoming, weeklyRevenue, weeklyAppts,
    completedThisWeek, noShowThisWeek, cancelledThisWeek,
    todaysRevenue, todayCompleted, todayCancelled,
    activeCustomers, newCustomers, activeStaff,
    statusBreakdown, byServiceRaw, byStaffRaw, last7,
  ] = await Promise.all([
    db.appointment.count({ where: { organizationId: org.id, startTime: { gte: startOfDay, lte: endOfDay }, status: { notIn: ["cancelled"] } } }),
    db.appointment.findMany({ where: { organizationId: org.id, startTime: { gte: now }, status: { in: ["pending", "confirmed"] } }, include: { service: true, staff: true, customer: true }, orderBy: { startTime: "asc" }, take: 6 }),
    db.appointment.aggregate({ _sum: { total: true, price: true }, where: { organizationId: org.id, status: { in: ["completed", "confirmed"] }, startTime: { gte: startOfWeek, lte: now } } }),
    db.appointment.count({ where: { organizationId: org.id, startTime: { gte: startOfWeek, lte: now }, status: { notIn: ["cancelled"] } } }),
    db.appointment.count({ where: { organizationId: org.id, status: "completed", startTime: { gte: startOfWeek, lte: now } } }),
    db.appointment.count({ where: { organizationId: org.id, status: "no_show", startTime: { gte: startOfWeek, lte: now } } }),
    db.appointment.count({ where: { organizationId: org.id, status: "cancelled", startTime: { gte: startOfWeek, lte: now } } }),
    db.appointment.aggregate({ _sum: { total: true, price: true }, where: { organizationId: org.id, status: { in: ["completed", "confirmed"] }, startTime: { gte: startOfDay, lte: endOfDay } } }),
    db.appointment.count({ where: { organizationId: org.id, status: "completed", startTime: { gte: startOfDay, lte: endOfDay } } }),
    db.appointment.count({ where: { organizationId: org.id, status: "cancelled", startTime: { gte: startOfDay, lte: endOfDay } } }),
    db.customer.count({ where: { organizationId: org.id, appointments: { some: { startTime: { gte: startOfWeek } } } } }),
    db.customer.count({ where: { organizationId: org.id, createdAt: { gte: startOfWeek } } }),
    db.staffProfile.count({ where: { organizationId: org.id, isActive: true } }),
    db.appointment.groupBy({ by: ["status"], where: { organizationId: org.id, startTime: { gte: startOfWeek, lte: now } }, _count: true }),
    db.appointment.groupBy({ by: ["serviceId"], where: { organizationId: org.id, startTime: { gte: startOfWeek, lte: now }, status: { notIn: ["cancelled"] } }, _count: true, _sum: { total: true, price: true } }),
    db.appointment.groupBy({ by: ["staffId"], where: { organizationId: org.id, startTime: { gte: startOfWeek, lte: now }, status: { notIn: ["cancelled"] }, staffId: { not: null } }, _count: true, _sum: { total: true, price: true } }),
    db.appointment.findMany({ where: { organizationId: org.id, status: { in: ["completed", "confirmed"] }, startTime: { gte: startOfWeek, lte: now } }, select: { startTime: true, total: true, price: true } }),
  ])

  const [services, staff] = await Promise.all([
    db.service.findMany({ where: { organizationId: org.id } }),
    db.staffProfile.findMany({ where: { organizationId: org.id } }),
  ])

  // Build 7-day revenue series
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
      revenue: inDay.reduce((s, a) => s + (a.total || a.price), 0),
      bookings: inDay.length,
    })
  }

  const noShowRate = completedThisWeek + noShowThisWeek > 0 ? Math.round((noShowThisWeek / (completedThisWeek + noShowThisWeek)) * 100) : 0
  const weeklyRevenueTotal = (weeklyRevenue._sum.total ?? 0) > 0 ? weeklyRevenue._sum.total! : (weeklyRevenue._sum.price ?? 0)
  const todaysRevenueTotal = (todaysRevenue._sum.total ?? 0) > 0 ? todaysRevenue._sum.total! : (todaysRevenue._sum.price ?? 0)
  const avgValue = weeklyAppts > 0 ? Math.round(weeklyRevenueTotal / weeklyAppts) : 0

  // Top services
  const topServices = byServiceRaw.map((b) => ({
    name: services.find((s) => s.id === b.serviceId)?.name ?? "Unknown",
    count: b._count,
    revenue: (b._sum.total ?? 0) > 0 ? b._sum.total! : (b._sum.price ?? 0),
  })).sort((a, b) => b.revenue - a.revenue).slice(0, 5)

  // Top staff
  const topStaff = byStaffRaw.map((b) => ({
    name: staff.find((s) => s.id === b.staffId)?.name ?? "Unknown",
    count: b._count,
    revenue: (b._sum.total ?? 0) > 0 ? b._sum.total! : (b._sum.price ?? 0),
    color: staff.find((s) => s.id === b.staffId)?.color ?? "#6366F1",
  })).sort((a, b) => b.revenue - a.revenue).slice(0, 5)

  // Status breakdown for donut
  const statusData = statusBreakdown.map(s => ({ name: s.status.replace("_", " "), value: s._count }))

  return (
    <PageContainer>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Welcome, {user.name?.split(" ")[0] ?? user.email.split("@")[0]}</h1>
          <p className="text-sm text-muted-foreground mt-1">{org.name} · {role.toUpperCase()} view</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/calendar"><Calendar className="h-4 w-4 mr-1" />Calendar</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/appointments/new"><CalendarPlus className="h-4 w-4 mr-1" />New Appointment</Link>
          </Button>
        </div>
      </div>

      {/* Quick Actions Bar */}
      <div className="flex items-center gap-2 mb-5 overflow-x-auto pb-1 scrollbar-premium">
        <QuickAction href="/appointments/new" icon={CalendarPlus} label="New Appointment" />
        <QuickAction href="/customers/new" icon={UserPlus} label="New Customer" />
        <QuickAction href="/services/new" icon={Scissors} label="New Service" />
        <QuickAction href="/staff/new" icon={UserCog} label="Add Staff" />
        <QuickAction href="/reports" icon={BarChart3} label="Reports" />
      </div>

      {/* KPI Strip — expanded to 8 cards */}
      <DashboardKpis
        todaysCount={todaysCount}
        upcomingCount={upcoming.length}
        weeklyRevenue={weeklyRevenueTotal}
        weeklyBookings={weeklyAppts}
        noShowRate={noShowRate}
        currency={org.currency}
      />

      {/* Additional KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
        <KpiCard label="Revenue Today" value={formatCurrency(todaysRevenueTotal, org.currency)} icon={DollarSign} tone="success" href="/reports" />
        <KpiCard label="Completed Today" value={String(todayCompleted)} icon={CheckCircle2} tone="default" href="/appointments?status=completed" />
        <KpiCard label="Cancelled Today" value={String(todayCancelled)} icon={XCircle} tone="destructive" href="/appointments?status=cancelled" />
        <KpiCard label="Avg. Booking Value" value={formatCurrency(avgValue, org.currency)} icon={TrendingUp} tone="default" href="/reports" />
        <KpiCard label="Active Customers" value={String(activeCustomers)} icon={Users} tone="default" href="/customers" />
        <KpiCard label="New Customers" value={String(newCustomers)} icon={Zap} tone="success" href="/customers" />
        <KpiCard label="Active Staff" value={String(activeStaff)} icon={UserCog} tone="default" href="/staff" />
        <KpiCard label="Cancelled (7d)" value={String(cancelledThisWeek)} icon={AlertTriangle} tone="destructive" href="/appointments?status=cancelled" />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        {/* Revenue trend — 2/3 width */}
        <Link href="/reports" className="lg:col-span-2 block">
          <Card className="hover:shadow-premium-lg transition-shadow cursor-pointer h-full">
            <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-base">Revenue & Bookings · last 7 days</CardTitle>
              <Badge variant="secondary" className="text-[10px]">{weeklyAppts} bookings</Badge>
            </CardHeader>
            <CardContent>
              <RevenueChart data={series} currency={org.currency} />
            </CardContent>
          </Card>
        </Link>

        {/* Status breakdown donut — 1/3 width */}
        <Link href="/appointments" className="block">
          <Card className="hover:shadow-premium-lg transition-shadow cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Status Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {statusData.map((s) => {
                  const total = statusData.reduce((sum, d) => sum + d.value, 0)
                  const pct = total > 0 ? Math.round((s.value / total) * 100) : 0
                  const color = s.name === "confirmed" ? "#10B981" : s.name === "pending" ? "#F59E0B" : s.name === "completed" ? "#6366F1" : s.name === "no show" ? "#EF4444" : "#6B7280"
                  return (
                    <div key={s.name}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="flex items-center gap-1.5 capitalize">
                          <span className="w-2 h-2 rounded-full" style={{ background: color }} />
                          {s.name}
                        </span>
                        <span className="font-semibold">{s.value} ({pct}%)</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                      </div>
                    </div>
                  )
                })}
                {statusData.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">No data this week</p>}
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Upcoming + Top Services/Staff row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
        {/* Today's schedule + upcoming — 1/3 */}
        <Card className="hover:shadow-premium-lg transition-shadow">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base">Upcoming</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/appointments">View all <ChevronRight className="w-3 h-3 ml-0.5" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <UpcomingAppointments appointments={upcoming} />
          </CardContent>
        </Card>

        {/* Top services — 1/3 */}
        <Link href="/services" className="block">
          <Card className="hover:shadow-premium-lg transition-shadow cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-1.5"><Activity className="w-4 h-4 text-primary" />Top Services (7d)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {topServices.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground w-4">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{s.name}</span>
                        <span className="text-xs font-semibold whitespace-nowrap">{formatCurrency(s.revenue, org.currency)}</span>
                      </div>
                      <div className="h-1 rounded-full bg-muted overflow-hidden mt-0.5">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${topServices[0].revenue > 0 ? (s.revenue / topServices[0].revenue) * 100 : 0}%` }} />
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">{s.count}</Badge>
                  </div>
                ))}
                {topServices.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No data</p>}
              </div>
            </CardContent>
          </Card>
        </Link>

        {/* Top staff — 1/3 */}
        <Link href="/staff" className="block">
          <Card className="hover:shadow-premium-lg transition-shadow cursor-pointer h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-1.5"><Users className="w-4 h-4 text-primary" />Staff Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {topStaff.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0" style={{ background: s.color }}>
                      {s.name.split(" ").map(p => p[0]).slice(0, 2).join("")}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{s.name}</span>
                        <span className="text-xs font-semibold whitespace-nowrap">{formatCurrency(s.revenue, org.currency)}</span>
                      </div>
                      <div className="h-1 rounded-full bg-muted overflow-hidden mt-0.5">
                        <div className="h-full rounded-full" style={{ width: `${topStaff[0].revenue > 0 ? (s.revenue / topStaff[0].revenue) * 100 : 0}%`, background: s.color }} />
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">{s.count}</Badge>
                  </div>
                ))}
                {topStaff.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No data</p>}
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </PageContainer>
  )
}

// ---------- Quick Action Button ----------
function QuickAction({ href, icon: Icon, label }: { href: string; icon: typeof CalendarPlus; label: string }) {
  return (
    <Button variant="outline" size="sm" asChild className="shrink-0">
      <Link href={href}>
        <Icon className="h-3.5 w-3.5 mr-1" />
        {label}
      </Link>
    </Button>
  )
}

// ---------- KPI Card (clickable) ----------
function KpiCard({ label, value, icon: Icon, tone, href }: { label: string; value: string; icon: typeof DollarSign; tone: "default" | "success" | "destructive"; href: string }) {
  const toneClass = {
    success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    destructive: "bg-red-500/10 text-red-600 dark:text-red-400",
    default: "bg-primary/10 text-primary",
  }[tone]

  return (
    <Link href={href} className="block">
      <Card className="hover:shadow-premium-lg transition-all hover:-translate-y-0.5 cursor-pointer h-full">
        <CardContent className="p-3">
          <div className="flex items-start justify-between">
            <div className="space-y-0.5 min-w-0">
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide truncate">{label}</p>
              <p className="text-lg font-bold tabular-nums">{value}</p>
            </div>
            <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", toneClass)}>
              <Icon className="w-4 h-4" />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}
