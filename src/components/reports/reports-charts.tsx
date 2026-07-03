"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line, Brush } from "recharts"
import { cn } from "@/lib/utils"

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount) } catch { return `$${amount.toFixed(0)}` }
}

const PIE_COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"]

export function ReportsCharts({
  timeseries,
  byService,
  byStaff,
  statusBreakdown,
  currency,
}: {
  timeseries: { date: string; bookings: number; revenue: number; cancelled: number }[]
  byService: { name: string; count: number; revenue: number }[]
  byStaff: { name: string; count: number; revenue: number }[]
  statusBreakdown: { name: string; value: number }[]
  currency: string
}) {
  const [granularity, setGranularity] = useState<"daily" | "weekly" | "monthly">("daily")
  const [serviceMetric, setServiceMetric] = useState<"bookings" | "revenue">("bookings")
  const [staffMetric, setStaffMetric] = useState<"bookings" | "revenue">("bookings")

  // Group timeseries dynamically
  const tsFormatted = timeseries.map((t) => ({ ...t, label: new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric" }) }))
  
  let chartData = tsFormatted
  if (granularity === "weekly" && tsFormatted.length > 0) {
    const grouped = []
    for (let i = 0; i < tsFormatted.length; i += 7) {
      const chunk = tsFormatted.slice(i, i + 7)
      const bookings = chunk.reduce((sum, c) => sum + c.bookings, 0)
      const revenue = chunk.reduce((sum, c) => sum + c.revenue, 0)
      const label = `Week ${Math.floor(i / 7) + 1}`
      grouped.push({ label, bookings, revenue, date: chunk[0].date })
    }
    chartData = grouped
  } else if (granularity === "monthly" && tsFormatted.length > 0) {
    const bookings = tsFormatted.reduce((sum, c) => sum + c.bookings, 0)
    const revenue = tsFormatted.reduce((sum, c) => sum + c.revenue, 0)
    chartData = [{ label: "Month View", bookings, revenue, date: tsFormatted[0]?.date ?? "" }]
  }

  // Prepend rank indexes
  const rankedServices = byService.map((s, i) => ({
    name: `${i + 1}. ${s.name}`,
    count: s.count,
    revenue: s.revenue,
  }))

  const rankedStaff = byStaff.map((s, i) => ({
    name: `${i + 1}. ${s.name}`,
    count: s.count,
    revenue: s.revenue,
  }))

  const sortedServices = [...rankedServices]
    .sort((a, b) => serviceMetric === "bookings" ? b.count - a.count : b.revenue - a.revenue)
    .slice(0, 8)

  const sortedStaff = [...rankedStaff]
    .sort((a, b) => staffMetric === "bookings" ? b.count - a.count : b.revenue - a.revenue)
    .slice(0, 8)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Trend chart */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-semibold">Bookings & Revenue Trend</CardTitle>
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
              {(["daily", "weekly", "monthly"] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGranularity(g)}
                  className={cn(
                    "px-2.5 py-1 rounded-md font-medium transition-all capitalize",
                    granularity === g ? "bg-background text-foreground shadow-sm font-semibold" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={36} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={50} tickFormatter={(v) => formatCurrency(Number(v), currency)} />
                  <Tooltip contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line yAxisId="left" type="monotone" dataKey="bookings" stroke="var(--chart-1)" strokeWidth={2} dot={false} name="Bookings" />
                  <Line yAxisId="right" type="monotone" dataKey="revenue" stroke="var(--chart-2)" strokeWidth={2} dot={false} name="Revenue" />
                  <Brush dataKey="label" height={16} stroke="var(--border)" tickFormatter={() => ""} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Donut chart */}
        <Card>
          <CardHeader><CardTitle className="text-base font-semibold">Status Breakdown</CardTitle></CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row items-center gap-4 h-[260px]">
              <div className="flex-1 w-full h-full min-h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={70}>
                      {statusBreakdown.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-44 space-y-1.5 text-xs text-muted-foreground shrink-0 border-t sm:border-t-0 sm:border-l pt-3 sm:pt-0 sm:pl-4">
                {statusBreakdown.map((s, i) => {
                  const total = statusBreakdown.reduce((sum, d) => sum + d.value, 0)
                  const pct = total > 0 ? Math.round((s.value / total) * 100) : 0
                  return (
                    <div key={s.name} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 capitalize font-medium text-foreground">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        {s.name}
                      </span>
                      <span className="font-semibold text-foreground">{s.value} ({pct}%)</span>
                    </div>
                  )
                })}
                {statusBreakdown.length === 0 && <div className="text-center py-8">No bookings yet</div>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bookings by service */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-semibold">Service Performance</CardTitle>
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                onClick={() => setServiceMetric("bookings")}
                className={cn("px-2 py-0.5 rounded-md transition-all", serviceMetric === "bookings" ? "bg-background shadow-sm font-semibold" : "text-muted-foreground")}
              >
                Bookings
              </button>
              <button
                onClick={() => setServiceMetric("revenue")}
                className={cn("px-2 py-0.5 rounded-md transition-all", serviceMetric === "revenue" ? "bg-background shadow-sm font-semibold" : "text-muted-foreground")}
              >
                Revenue
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sortedServices} layout="vertical" margin={{ top: 0, right: 8, left: 80, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} vertical={true} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} tickFormatter={serviceMetric === "revenue" ? (v) => formatCurrency(Number(v), currency) : undefined} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={110} />
                  <Tooltip contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={serviceMetric === "revenue" ? (v: number) => formatCurrency(v, currency) : undefined} />
                  <Bar dataKey={serviceMetric === "bookings" ? "count" : "revenue"} fill="var(--chart-3)" radius={[0, 4, 4, 0]} name={serviceMetric === "bookings" ? "Bookings" : "Revenue"} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Revenue by staff */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-semibold">Staff Utilization</CardTitle>
            <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs">
              <button
                onClick={() => setStaffMetric("bookings")}
                className={cn("px-2 py-0.5 rounded-md transition-all", staffMetric === "bookings" ? "bg-background shadow-sm font-semibold" : "text-muted-foreground")}
              >
                Bookings
              </button>
              <button
                onClick={() => setStaffMetric("revenue")}
                className={cn("px-2 py-0.5 rounded-md transition-all", staffMetric === "revenue" ? "bg-background shadow-sm font-semibold" : "text-muted-foreground")}
              >
                Revenue
              </button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sortedStaff} layout="vertical" margin={{ top: 0, right: 8, left: 80, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} vertical={true} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} tickFormatter={staffMetric === "revenue" ? (v) => formatCurrency(Number(v), currency) : undefined} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={110} />
                  <Tooltip contentStyle={{ background: "var(--background)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={staffMetric === "revenue" ? (v: number) => formatCurrency(v, currency) : undefined} />
                  <Bar dataKey={staffMetric === "bookings" ? "count" : "revenue"} fill="var(--chart-4)" radius={[0, 4, 4, 0]} name={staffMetric === "bookings" ? "Bookings" : "Revenue"} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base font-semibold">Top Services List</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="divide-y">
            {byService.map((s, idx) => (
              <div key={s.name} className="flex items-center justify-between p-3 text-sm hover:bg-muted/10 transition-colors">
                <span className="font-medium truncate">{idx + 1}. {s.name}</span>
                <div className="flex items-center gap-4">
                  <span className="text-muted-foreground text-xs">{s.count} bookings</span>
                  <span className="font-semibold">{formatCurrency(s.revenue, currency)}</span>
                </div>
              </div>
            ))}
            {byService.length === 0 && <div className="py-8 text-center text-sm text-muted-foreground">No data in this period.</div>}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
