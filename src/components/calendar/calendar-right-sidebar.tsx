"use client"

import { useState } from "react"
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
  parseISO,
} from "date-fns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, DollarSign, Users, CheckCircle2, XCircle, AlertTriangle, Bell } from "lucide-react"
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

  // Compute summary stats for the current view's appointments
  const stats = {
    total: appointments.length,
    revenue: appointments.filter(a => ["confirmed", "completed"].includes(a.status)).reduce((s, a) => s + (a.total || a.price), 0),
    pending: appointments.filter(a => a.status === "pending").length,
    confirmed: appointments.filter(a => a.status === "confirmed").length,
    cancelled: appointments.filter(a => a.status === "cancelled").length,
    noShow: appointments.filter(a => a.status === "no_show").length,
  }

  // Mini calendar
  const miniStart = startOfWeek(startOfMonth(miniMonth), { weekStartsOn: 0 })
  const miniEnd = endOfWeek(endOfMonth(miniMonth), { weekStartsOn: 0 })
  const miniDays = eachDayOfInterval({ start: miniStart, end: miniEnd })

  // Days that have appointments
  const daysWithAppts = new Set(
    appointments.map(a => format(a.startTime, "yyyy-MM-dd"))
  )

  function onMiniDayClick(day: Date) {
    const params = new URLSearchParams()
    params.set("view", "day")
    params.set("date", format(day, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
  }

  // Upcoming reminders (next 5 appointments)
  const now = new Date()
  const upcoming = appointments
    .filter(a => a.startTime >= now && a.status !== "cancelled")
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
    .slice(0, 4)

  return (
    <div className="w-72 shrink-0 hidden lg:flex flex-col gap-3 p-3 border-l bg-muted/20 overflow-y-auto scrollbar-premium">
      {/* Mini Calendar */}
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
              const hasAppts = daysWithAppts.has(format(day, "yyyy-MM-dd"))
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
                >
                  {format(day, "d")}
                  {hasAppts && !isSelected && (
                    <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary" />
                  )}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Today's Summary */}
      <Card className="shadow-premium">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5 text-primary" />
            Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 pb-3">
          {/* Revenue + total */}
          <div className="grid grid-cols-2 gap-2">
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

          {/* Status breakdown */}
          <div className="space-y-1 pt-1">
            <StatRow icon={Clock} label="Pending" count={stats.pending} color="amber" />
            <StatRow icon={CheckCircle2} label="Confirmed" count={stats.confirmed} color="emerald" />
            <StatRow icon={XCircle} label="Cancelled" count={stats.cancelled} color="gray" />
            <StatRow icon={AlertTriangle} label="No Show" count={stats.noShow} color="red" />
          </div>
        </CardContent>
      </Card>

      {/* Upcoming reminders */}
      {upcoming.length > 0 && (
        <Card className="shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-primary" />
              Upcoming
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 space-y-1.5">
            {upcoming.map((a) => (
              <div key={a.id} className="flex items-center gap-2 text-xs py-1 border-b last:border-0">
                <div className="w-10 text-right shrink-0">
                  <div className="font-medium">{format(a.startTime, "h:mm")}</div>
                  <div className="text-[9px] text-muted-foreground">{format(a.startTime, "a")}</div>
                </div>
                <div className={cn("w-0.5 h-8 rounded-full",
                  a.status === "confirmed" ? "bg-emerald-500" :
                  a.status === "pending" ? "bg-amber-500" : "bg-muted-foreground"
                )} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{format(a.startTime, "EEE, MMM d")}</div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {a.status === "confirmed" ? "✓" : a.status === "pending" ? "⏳" : ""} {a.paymentStatus}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}

function StatRow({ icon: Icon, label, count, color }: { icon: typeof Clock; label: string; count: number; color: string }) {
  const colors: Record<string, string> = {
    amber: "text-amber-600 dark:text-amber-400",
    emerald: "text-emerald-600 dark:text-emerald-400",
    gray: "text-muted-foreground",
    red: "text-red-600 dark:text-red-400",
  }
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className={cn("w-3 h-3", colors[color])} />
        {label}
      </span>
      <span className="font-semibold">{count}</span>
    </div>
  )
}
