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
import { ChevronLeft, ChevronRight, Zap } from "lucide-react"
import { cn } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  total: number
  paymentStatus: string
  service: { name: string; color: string }
  customer: { firstName: string; lastName: string }
  staff: { id: string; name: string; color: string } | null
}

export function CalendarLeftSidebar({
  appointments,
  currentDate,
}: {
  appointments: Appt[]
  currentDate: Date
}) {
  const router = useRouter()
  const [miniMonth, setMiniMonth] = useState(new Date(currentDate))
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 10_000)
    return () => clearInterval(interval)
  }, [])

  // Mini calendar
  const miniStart = startOfWeek(startOfMonth(miniMonth), { weekStartsOn: 0 })
  const miniEnd = endOfWeek(endOfMonth(miniMonth), { weekStartsOn: 0 })
  const miniDays = eachDayOfInterval({ start: miniStart, end: miniEnd })

  // Count appts per day for heatmap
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

  // Up Next: next 3 appointments with countdown
  const upcoming = appointments
    .filter(a => a.startTime >= now && a.status !== "cancelled")
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
    .slice(0, 3)

  return (
    <div className="w-64 shrink-0 hidden lg:flex flex-col gap-3 p-3 border-r bg-card/30 overflow-y-auto scrollbar-premium">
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
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} className="text-[9px] font-medium text-muted-foreground py-0.5">{d}</div>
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
                    "aspect-square rounded-md text-[10px] font-medium transition-all relative flex items-center justify-center",
                    !inMonth && "text-muted-foreground/30",
                    inMonth && !isTodayDate && !isSelected && "hover:bg-accent",
                    isTodayDate && !isSelected && "bg-primary/10 text-primary font-bold",
                    isSelected && "bg-primary text-primary-foreground",
                  )}
                  style={count > 0 && !isSelected ? { background: `rgba(79, 70, 229, ${0.1 + intensity * 0.3})` } : undefined}
                  title={count > 0 ? `${count} appointment${count !== 1 ? "s" : ""}` : "No appointments"}
                >
                  {format(day, "d")}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Up Next widget */}
      {upcoming.length > 0 && (
        <Card className="shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-primary" />
              Up Next
            </CardTitle>
          </CardHeader>
          <CardContent className="pb-3 space-y-1.5">
            {upcoming.map((a) => {
              const minsUntil = differenceInMinutes(a.startTime, now)
              const countdown = minsUntil < 60
                ? `${minsUntil}m`
                : minsUntil < 1440
                ? `${Math.floor(minsUntil / 60)}h`
                : `${Math.floor(minsUntil / 1440)}d`
              const statusLabel = a.status === "confirmed" ? "Confirmed" : a.status === "pending" ? "Pending" : a.status === "completed" ? "Done" : a.status
              return (
                <div
                  key={a.id}
                  className="flex items-start gap-2 p-2 rounded-lg hover:bg-muted/40 transition-colors cursor-pointer"
                  title={`${a.customer.firstName} ${a.customer.lastName} - ${a.service.name} at ${format(a.startTime, "h:mm a")} (${statusLabel})`}
                  onClick={() => router.push(`/appointments/${a.id}`)}
                >
                  <div className={cn(
                    "w-10 h-10 rounded-lg flex flex-col items-center justify-center shrink-0 text-white",
                    a.status === "confirmed" ? "bg-emerald-500" : "bg-amber-500"
                  )}>
                    <span className="text-[10px] font-bold leading-none">{format(a.startTime, "h:mm")}</span>
                    <span className="text-[7px] leading-none mt-0.5 uppercase">{format(a.startTime, "a")}</span>
                  </div>
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="font-medium text-xs leading-tight truncate">{a.customer.firstName} {a.customer.lastName}</div>
                    <div className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">{a.service.name}</div>
                    <div className="mt-0.5 truncate text-[9px] leading-tight text-muted-foreground/70">{statusLabel} - {a.staff?.name ?? "Any staff"}</div>
                  </div>
                  <div className={cn(
                    "text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap",
                    minsUntil < 60 ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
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
