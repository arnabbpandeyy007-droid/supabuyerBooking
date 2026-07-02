"use client"

import { useState } from "react"
import Link from "next/link"
import { format, startOfWeek, addDays, isToday, isSameDay } from "date-fns"
import { Check, Clock, Sparkles, AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  service: { name: string; color: string; durationMin: number }
  staff: { id: string; name: string; color: string } | null
  customer: { firstName: string; lastName: string; email: string; phone: string | null }
  isFirstTime: boolean
  customerNoShowCount: number
  paymentStatus?: string
  total?: number
}

const START_HOUR = 8
const END_HOUR = 20
const HOUR_HEIGHT = 56 // px per hour

function getTopForTime(date: Date): number {
  const h = date.getHours() - START_HOUR
  const m = date.getMinutes()
  return (h + m / 60) * HOUR_HEIGHT
}

function getHeightForDuration(start: Date, end: Date): number {
  const mins = (end.getTime() - start.getTime()) / (60 * 1000)
  return Math.max((mins / 60) * HOUR_HEIGHT, 22)
}

export function CalendarWeekGrid({
  appointments,
  currentDate,
}: {
  appointments: Appt[]
  currentDate: Date
}) {
  const [hovered, setHovered] = useState<string | null>(null)
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => i + START_HOUR)

  // Group by day
  const apptsByDay = new Map<string, Appt[]>()
  for (const a of appointments) {
    const key = format(a.startTime, "yyyy-MM-dd")
    if (!apptsByDay.has(key)) apptsByDay.set(key, [])
    apptsByDay.get(key)!.push(a)
  }

  // Current time indicator
  const now = new Date()
  const showTimeIndicator = hours.some(h => now.getHours() === h) || (now.getHours() >= START_HOUR && now.getHours() <= END_HOUR)
  const timeIndicatorTop = ((now.getHours() - START_HOUR) + now.getMinutes() / 60) * HOUR_HEIGHT

  return (
    <div className="flex flex-col h-full">
      {/* Day headers — horizontal scroll on mobile */}
      <div className="overflow-x-auto scrollbar-premium">
        <div className="grid grid-cols-[50px_repeat(7,minmax(80px,1fr))] border-b sticky top-0 bg-background z-10 min-w-[700px]">
          <div className="p-2 text-xs text-muted-foreground text-right pr-2">
            {format(currentDate, "zzz")}
          </div>
          {days.map((day) => {
            const isTodayDate = isToday(day)
            const isSelected = isSameDay(day, currentDate)
            return (
              <div key={day.toISOString()} className={cn("p-2 text-center border-l", isTodayDate && "bg-primary/5")}>
                <div className="text-[10px] uppercase text-muted-foreground font-medium">{format(day, "EEE")}</div>
                <div className={cn(
                  "text-base font-bold mt-0.5 inline-flex items-center justify-center w-7 h-7 rounded-full",
                  isTodayDate ? "bg-primary text-primary-foreground" : isSelected ? "bg-muted" : ""
                )}>
                  {format(day, "d")}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Time grid — horizontal scroll on mobile */}
      <div className="flex-1 overflow-auto scrollbar-premium">
        <div className="grid grid-cols-[50px_repeat(7,minmax(80px,1fr))] relative min-w-[700px]">
          {/* Time labels */}
          <div className="relative">
            {hours.map((h) => (
              <div key={h} className="text-[10px] text-muted-foreground text-right pr-2 -translate-y-1.5" style={{ height: HOUR_HEIGHT }}>
                {format(new Date().setHours(h, 0, 0, 0), "h:mm")}
              </div>
            ))}
          </div>

          {/* Day columns */}
          {days.map((day) => {
            const dayKey = format(day, "yyyy-MM-dd")
            const dayAppts = apptsByDay.get(dayKey) ?? []
            const isTodayCol = isToday(day)
            return (
              <div key={day.toISOString()} className={cn("relative border-l", isTodayCol && "bg-primary/[0.02]")}>
                {/* Hour lines */}
                {hours.map((h) => (
                  <div key={h} className="border-t border-border/40" style={{ height: HOUR_HEIGHT }} />
                ))}
                {/* Current time indicator */}
                {isTodayCol && showTimeIndicator && (
                  <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: timeIndicatorTop }}>
                    <div className="relative">
                      <div className="absolute -left-1 -top-1.5 w-3 h-3 rounded-full bg-red-500" />
                      <div className="h-0.5 bg-red-500" />
                    </div>
                  </div>
                )}
                {/* Appointments */}
                {dayAppts.map((a) => (
                  <WeekApptCard key={a.id} a={a} hovered={hovered === a.id} onHover={setHovered} />
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function WeekApptCard({ a, hovered, onHover }: { a: Appt; hovered: boolean; onHover: (id: string | null) => void }) {
  const top = getTopForTime(a.startTime)
  const height = getHeightForDuration(a.startTime, a.endTime)
  const isShort = height < 40

  return (
    <div
      className="absolute left-0.5 right-0.5 z-10"
      style={{ top, height }}
      onMouseEnter={() => onHover(a.id)}
      onMouseLeave={() => onHover(null)}
    >
      <Link
        href={`/appointments/${a.id}`}
        className="block h-full rounded-lg text-white text-[10px] p-1.5 overflow-hidden transition-all hover:shadow-lg hover:z-30 hover:scale-[1.02]"
        style={{ background: a.service.color }}
      >
        <div className="flex items-start justify-between gap-1">
          <span className="font-bold truncate">{format(a.startTime, "h:mm")}</span>
          {a.status === "confirmed" && <Check className="w-2.5 h-2.5 shrink-0" />}
          {a.status === "pending" && <Clock className="w-2.5 h-2.5 shrink-0" />}
          {a.status === "no_show" && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
        </div>
        <div className="font-semibold uppercase text-[9px] tracking-tight truncate">{a.service.name}</div>
        {!isShort && (
          <div className="truncate opacity-90">{a.customer.firstName} {a.customer.lastName}</div>
        )}
        {/* Tags */}
        {!isShort && (
          <div className="flex gap-1 mt-0.5">
            {a.isFirstTime && (
              <span className="text-[8px] px-1 py-0 rounded bg-emerald-500/30 font-bold uppercase">First-time</span>
            )}
            {a.customerNoShowCount >= 2 && (
              <span className="text-[8px] px-1 py-0 rounded bg-red-500/30 font-bold uppercase">VIP</span>
            )}
          </div>
        )}
      </Link>

      {/* Hover preview */}
      {hovered && (
        <div className="absolute z-40 left-full top-0 ml-2 w-56 bg-popover border rounded-xl shadow-premium-lg p-3 text-xs text-popover-foreground">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="font-semibold text-sm">{a.service.name}</div>
            <span className="w-2 h-2 rounded-full shrink-0 mt-1" style={{ background: a.service.color }} />
          </div>
          <div className="text-muted-foreground mb-2">
            {format(a.startTime, "EEE, MMM d · h:mm a")} – {format(a.endTime, "h:mm a")}
          </div>
          <div className="space-y-1">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Customer</span>
              <span className="font-medium text-right">{a.customer.firstName} {a.customer.lastName}</span>
            </div>
            {a.staff && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Staff</span>
                <span className="font-medium text-right">{a.staff.name}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Status</span>
              <span className="font-medium text-right capitalize">{a.status.replace("_", " ")}</span>
            </div>
            {a.paymentStatus && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Payment</span>
                <span className="font-medium text-right capitalize">{a.paymentStatus.replace("_", " ")}</span>
              </div>
            )}
          </div>
          <div className="mt-2 pt-2 border-t text-[10px] text-muted-foreground">Click to open →</div>
        </div>
      )}
    </div>
  )
}
