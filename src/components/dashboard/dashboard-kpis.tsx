import { Card, CardContent } from "@/components/ui/card"
import { CalendarDays, Clock, DollarSign, TrendingUp, AlertTriangle, CalendarCheck } from "lucide-react"
import { cn } from "@/lib/utils"

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)
  } catch {
    return `$${amount.toFixed(2)}`
  }
}

type Kpi = {
  label: string
  value: string
  sub?: string
  icon: typeof CalendarDays
  tone: "default" | "success" | "warning" | "destructive"
}

export function DashboardKpis({
  todaysCount,
  upcomingCount,
  weeklyRevenue,
  weeklyBookings,
  noShowRate,
  currency,
}: {
  todaysCount: number
  upcomingCount: number
  weeklyRevenue: number
  weeklyBookings: number
  noShowRate: number
  currency: string
}) {
  const kpis: Kpi[] = [
    {
      label: "Bookings today",
      value: String(todaysCount),
      sub: "All non-cancelled",
      icon: CalendarDays,
      tone: "default",
    },
    {
      label: "Upcoming",
      value: String(upcomingCount),
      sub: "Next appointments",
      icon: Clock,
      tone: "default",
    },
    {
      label: "Revenue (7d)",
      value: formatCurrency(weeklyRevenue, currency),
      sub: `${weeklyBookings} bookings`,
      icon: DollarSign,
      tone: "success",
    },
    {
      label: "No-show rate (7d)",
      value: `${noShowRate}%`,
      sub: noShowRate > 15 ? "Above target" : "Within target",
      icon: AlertTriangle,
      tone: noShowRate > 15 ? "destructive" : "default",
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {kpis.map((k) => (
        <Card key={k.label} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-start justify-between">
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-muted-foreground truncate">{k.label}</p>
                <p className="text-2xl font-semibold tracking-tight">{k.value}</p>
                {k.sub && <p className="text-[11px] text-muted-foreground truncate">{k.sub}</p>}
              </div>
              <div
                className={cn(
                  "w-9 h-9 rounded-lg flex items-center justify-center shrink-0",
                  k.tone === "success" && "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
                  k.tone === "warning" && "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                  k.tone === "destructive" && "bg-red-500/10 text-red-600 dark:text-red-400",
                  k.tone === "default" && "bg-muted text-muted-foreground",
                )}
              >
                <k.icon className="w-4 h-4" />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
