"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  isSameDay,
  addMonths,
  differenceInMinutes,
} from "date-fns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, DollarSign, Users, CheckCircle2, XCircle, AlertTriangle, Bell, Zap } from "lucide-react"
import { cn } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  price: number
  total: number
  paymentStatus: string
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(amount)
}

export function CalendarRightSidebar({
  appointments,
  currentDate,
  view,
}: {
  appointments: Appt[]
  currentDate: Date
  view: string
}) {
  const router = useRouter()
  const [miniMonth, setMiniMonth] = useState(new Date(currentDate))
  const [now, setNow] = useState(new Date())

  // Tick every minute for countdown timers
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(interval)
  }, [])

  // Compute summary stats
  const stats = {
    total: appointments.length,
    revenue: appointments.filter(a => ["confirmed", "completed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0),
    pending: appointments.filter(a => a.status === "pending").length,
    confirmed: appointments.filter(a => a.status === "confirmed").length,
    completed: appointments.filter(a => a.status === "completed").length,
    cancelled: appointments.filter(a => a.status === "cancelled").length,
    noShow: appointments.filter(a => a.status === "no_show").length,
  }

  // Mini calendar
  const miniStart = startOfWeek(startOfMonth(miniMonth), { weekStartsOn: 0 })
  const miniEnd = endOfWeek(endOfMonth(miniMonth), { weekStartsOn: 0 })
  const miniDays = eachDayOfInterval({ start: miniStart, end: miniEnd })

  // Count appointments per day for heatmap
  const apptCountByDay = new Map<string, number>()
  for (const a of appointments) {
    const key = format(a.startTime, "yyyy-MM-dd")
    apptCountByDay.set(key, (apptCountByDay.get(key) ?? 0) + 1)
  }
  const maxAppts = Math.max(1, ...Array.from(apptCountByDay.values()))

  function onMiniDayClick(day: Date) {
    const params = new URLSearchParams()
    params.set("view", "day")
    params.set("date", format(day, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
  }

  // Up Next — next 3 appointments with countdown
  const upcoming = appointments
    .filter(a => a.startTime >= now && a.status !== "cancelled")
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
    .slice(0, 3)

  // Donut chart data
  const donutData = [
    { label: "Confirmed", value: stats.confirmed, color: "#10B981" },
    { label: "Pending", value: stats.pending, color: "#F59E0B" },
    { label: "Completed", value: stats.completed, color: "#6366F1" },
    { label: "No Show", value: stats.noShow, color: "#EF4444" },
  ].filter(d => d.value > 0)

  return (
    <div className="w-72 shrink-0 hidden lg:flex flex-col gap-3 p-3 border-l bg-muted/20 overflow-y-auto scrollbar-premium">
      {/* Mini Calendar with heatmap */}
      <Card className="shadow-premium">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-semibold">{format(miniMonth, "MMMM yyyy")}</CardTitle>
            <div className="flex gap-0.5">
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setMiniMonth(addMonths(miniMonth, -1))}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setMiniMonth(addMonths(miniMonth, 1))}>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pb-3">
          <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
            {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
              <div key={i} className="text-[10px] font-medium text-muted-foreground py-0.5">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {miniDays.map((day) => {
              const inMonth = isSameMonth(day, miniMonth)
              const isTodayDate = isToday(day)
              const isSelected = isSameDay(day, currentDate)
              const count = apptCountByDay.get(format(day, "yyyy-MM-dd")) ?? 0
              const intensity = count > 0 ? Math.min(1, count / maxAppts) : 0
              return (
                <button
                  key={day.toISOString()}
                  onClick={() => onMiniDayClick(day)}
                  className={cn(
                    "aspect-square rounded-md text-[11px] font-medium transition-all relative flex items-center justify-center",
                    !inMonth && "text-muted-foreground/40",
                    inMonth && !isTodayDate && !isSelected && "hover:bg-accent",
                    isTodayDate && !isSelected && "bg-primary/10 text-primary font-bold",
                    isSelected && "bg-primary text-primary-foreground",
                  )}
                  style={
                    count > 0 && !isSelected
                      ? { background: `rgba(99, 102, 241, ${0.1 + intensity * 0.3})` }
                      : undefined
                  }
                  title={count > 0 ? `${count} appointment${count !== 1 ? "s" : ""}` : "No appointments"}
                >
                  {format(day, "d")}
                  {count > 0 && isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary-foreground/70" />
                  )}
                </button>
              )
            })}
          </div>
          {/* Heatmap legend */}
          <div className="flex items-center justify-between mt-2 pt-2 border-t">
            <span className="text-[9px] text-muted-foreground">Less</span>
            <div className="flex gap-0.5">
              {[0.1, 0.3, 0.5, 0.7, 1].map((i) => (
                <span key={i} className="w-2.5 h-2.5 rounded-sm" style={{ background: `rgba(99, 102, 241, ${i * 0.4 + 0.1})` }} />
              ))}
            </div>
            <span className="text-[9px] text-muted-foreground">More</span>
          </div>
        </CardContent>
      </Card>

      {/* Summary with donut chart */}
      <Card className="shadow-premium">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-primary" />
            Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="pb-3">
          <div className="grid grid-cols-2 gap-2 mb-2">
            <div className="rounded-lg bg-muted/50 p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-0.5">
                <DollarSign className="w-2.5 h-2.5" />Revenue
              </div>
              <div className="text-base font-bold">{formatCurrency(stats.revenue)}</div>
            </div>
            <div className="rounded-lg bg-muted/50 p-2.5">
              <div className="flex items-center gap-1 text-[10px] text-muted-foreground mb-0.5">
                <Users className="w-2.5 h-2.5" />Total
              </div>
              <div className="text-base font-bold">{stats.total}</div>
            </div>
          </div>

          {/* Donut chart */}
          {donutData.length > 0 && (
            <div className="flex items-center gap-3 py-2">
              <DonutChart data={donutData} total={stats.total} />
              <div className="flex-1 space-y-1">
                {donutData.map((d) => (
                  <div key={d.label} className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full" style={{ background: d.color }} />
                      {d.label}
                    </span>
                    <span className="font-semibold">{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Up Next with countdown */}
      {upcoming.length > 0 && (
        <Card className="shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-primary" />
              Up Next
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 space-y-2">
            {upcoming.map((a) => {
              const minsUntil = differenceInMinutes(a.startTime, now)
              const isTodayAppt = isToday(a.startTime)
              const countdown = minsUntil < 60
                ? `${minsUntil}m`
                : minsUntil < 1440
                ? `${Math.floor(minsUntil / 60)}h ${minsUntil % 60}m`
                : `${Math.floor(minsUntil / 1440)}d`
              return (
                <div key={a.id} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-muted/40 transition-colors">
                  <div className={cn(
                    "w-9 h-9 rounded-lg flex flex-col items-center justify-center shrink-0 text-white",
                    a.status === "confirmed" ? "bg-emerald-500" : "bg-amber-500"
                  )}>
                    <span className="text-[10px] font-bold leading-none">{format(a.startTime, "h:mm")}</span>
                    <span className="text-[8px] leading-none mt-0.5">{format(a.startTime, "a")}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-xs truncate">{format(a.startTime, "EEE, MMM d")}</div>
                    <div className="text-[10px] text-muted-foreground truncate">
                      {a.status === "confirmed" ? "✅" : "🕒"} {a.paymentStatus.replace("_", " ")}
                    </div>
                  </div>
                  <div className={cn(
                    "text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0",
                    isTodayAppt && minsUntil < 60 ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                  )}>
                    {countdown}
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ---------- Donut Chart ----------
function DonutChart({ data, total }: { data: { label: string; value: number; color: string }[]; total: number }) {
  const size = 64
  const stroke = 8
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius

  // Precompute offsets for each segment without mutation
  const segments = data.reduce<{ dash: number; offset: number; color: string }[]>((acc, d) => {
    const dash = (d.value / total) * circumference
    const offset = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].dash : 0
    acc.push({ dash, offset, color: d.color })
    return acc
  }, [])

  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
      {segments.map((seg, i) => (
        <circle
          key={i}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={seg.color}
          strokeWidth={stroke}
          strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
          strokeDashoffset={-seg.offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          strokeLinecap="butt"
        />
      ))}
      <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central" className="fill-foreground text-[11px] font-bold">
        {total}
      </text>
    </svg>
  )
}
