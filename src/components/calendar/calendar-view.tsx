"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  addDays,
  addMonths,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
} from "date-fns"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Sparkles, UserX, CalendarDays } from "lucide-react"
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
}

const STATUS_DOT: Record<string, string> = {
  pending: "ring-2 ring-amber-400",
  confirmed: "",
  completed: "opacity-70",
  no_show: "ring-2 ring-red-400",
}

export function CalendarView({
  appointments,
  services,
  initialView,
  initialDate,
}: {
  appointments: Appt[]
  staff: { id: string; name: string; color: string }[]
  services: { id: string; name: string; color: string }[]
  initialView: "day" | "week" | "month"
  initialDate: Date
}) {
  const router = useRouter()
  const [view, setView] = useState<"day" | "week" | "month" | "agenda">(initialView)
  const [cursor, setCursor] = useState<Date>(initialDate)
  const [jumpDate, setJumpDate] = useState<string>(format(initialDate, "yyyy-MM-dd"))

  const apptsByDay = useMemo(() => {
    const map = new Map<string, Appt[]>()
    for (const a of appointments) {
      const key = format(a.startTime, "yyyy-MM-dd")
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(a)
    }
    return map
  }, [appointments])

  // Collect unique service colors for the legend (only services that appear in current view)
  const legendServices = useMemo(() => {
    const seen = new Map<string, { name: string; color: string }>()
    for (const a of appointments) {
      if (!seen.has(a.service.name)) {
        seen.set(a.service.name, { name: a.service.name, color: a.service.color })
      }
    }
    return Array.from(seen.values()).slice(0, 8)
  }, [appointments])

  function navigate(direction: "prev" | "next" | "today") {
    if (direction === "today") {
      const now = new Date()
      setCursor(now)
      setJumpDate(format(now, "yyyy-MM-dd"))
      changeDate(now, view)
      return
    }
    const delta = direction === "next" ? 1 : -1
    const newCursor = view === "day" ? addDays(cursor, delta)
      : view === "week" ? addDays(cursor, delta * 7)
      : addMonths(cursor, delta)
    setCursor(newCursor)
    setJumpDate(format(newCursor, "yyyy-MM-dd"))
    changeDate(newCursor, view)
  }

  function changeView(v: "day" | "week" | "month" | "agenda") {
    setView(v)
    const params = new URLSearchParams()
    params.set("view", v)
    params.set("date", format(cursor, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
  }

  function changeDate(d: Date, v?: string) {
    setCursor(d)
    setJumpDate(format(d, "yyyy-MM-dd"))
    const params = new URLSearchParams()
    params.set("view", v ?? view)
    params.set("date", format(d, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
  }

  function handleJumpDate(value: string) {
    setJumpDate(value)
    const parsed = parseISO(value)
    if (!isNaN(parsed.getTime())) {
      changeDate(parsed)
    }
  }

  const headerLabel = useMemo(() => {
    if (view === "day") return format(cursor, "EEEE, MMMM d, yyyy")
    if (view === "week") {
      const s = startOfWeek(cursor, { weekStartsOn: 1 })
      const e = endOfWeek(cursor, { weekStartsOn: 1 })
      return `${format(s, "MMM d")} – ${format(e, "MMM d, yyyy")}`
    }
    return format(cursor, "MMMM yyyy")
  }, [view, cursor])

  const hasFirstTime = appointments.some((a) => a.isFirstTime)
  const hasNoShowRisk = appointments.some((a) => a.customerNoShowCount > 0)

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="sm" onClick={() => navigate("today")}>Today</Button>
          <Button variant="ghost" size="icon" onClick={() => navigate("prev")}><ChevronLeft className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => navigate("next")}><ChevronRight className="w-4 h-4" /></Button>
          <h2 className="text-lg font-semibold ml-1">{headerLabel}</h2>
          {/* Jump to date */}
          <div className="relative ml-2">
            <CalendarIcon className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input
              type="date"
              value={jumpDate}
              onChange={(e) => handleJumpDate(e.target.value)}
              className="h-8 w-[140px] pl-7 text-xs"
              aria-label="Jump to date"
            />
          </div>
        </div>
        <div className="inline-flex rounded-md border overflow-hidden">
          {(["day", "week", "month", "agenda"] as const).map((v) => (
            <button
              key={v}
              onClick={() => changeView(v)}
              className={cn("px-3 py-1.5 text-sm capitalize transition-colors", view === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {/* Legend + flags */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground font-medium">Legend:</span>
        {legendServices.length === 0 ? (
          <span className="text-muted-foreground">No appointments in view</span>
        ) : (
          legendServices.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-muted/60">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
              {s.name}
            </span>
          ))
        )}
        {hasFirstTime && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
            <Sparkles className="w-3 h-3" /> First-time
          </span>
        )}
        {hasNoShowRisk && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-700 dark:text-red-400">
            <UserX className="w-3 h-3" /> No-show history
          </span>
        )}
      </div>

      <Card>
        <CardContent className="p-2 sm:p-4">
          {view === "day" && <DayView cursor={cursor} apptsByDay={apptsByDay} />}
          {view === "week" && <WeekView cursor={cursor} apptsByDay={apptsByDay} />}
          {view === "month" && <MonthView cursor={cursor} apptsByDay={apptsByDay} onPickDay={(d) => { setView("day"); changeDate(d, "day") }} />}
        </CardContent>
      </Card>
    </div>
  )
}

function ApptBlock({ a, compact }: { a: Appt; compact?: boolean }) {
  const [hovered, setHovered] = useState(false)
  return (
    <div
      className="relative"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <Link
        href={`/appointments/${a.id}`}
        className={cn(
          "block rounded text-[11px] px-1.5 py-0.5 hover:opacity-90 transition-opacity text-white whitespace-nowrap overflow-hidden text-ellipsis",
          STATUS_DOT[a.status],
        )}
        style={{ background: a.service.color }}
      >
        <span className="font-medium">{format(a.startTime, "h:mm")} </span>
        {compact ? a.customer.firstName : a.service.name}
        {a.isFirstTime && <span className="ml-1" title="First-time customer">✨</span>}
        {a.customerNoShowCount > 0 && <span className="ml-1" title={`${a.customerNoShowCount} past no-show(s)`}>⚠</span>}
      </Link>
      {hovered && (
        <div className="absolute z-20 left-0 top-full mt-1 w-56 bg-popover border rounded-lg shadow-lg p-3 text-xs text-popover-foreground">
          <div className="font-medium text-sm mb-1">{a.service.name}</div>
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
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Customer type</span>
              <span className="font-medium text-right">
                {a.isFirstTime ? (
                  <span className="text-emerald-600 dark:text-emerald-400">First-time ✨</span>
                ) : (
                  "Returning"
                )}
              </span>
            </div>
            {a.customerNoShowCount > 0 && (
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">No-show history</span>
                <span className="font-medium text-right text-red-600 dark:text-red-400">{a.customerNoShowCount} past</span>
              </div>
            )}
          </div>
          <div className="mt-2 pt-2 border-t text-[10px] text-muted-foreground">Click to open details →</div>
        </div>
      )}
    </div>
  )
}

function DayView({ cursor, apptsByDay }: { cursor: Date; apptsByDay: Map<string, Appt[]> }) {
  const dayKey = format(cursor, "yyyy-MM-dd")
  const appts = apptsByDay.get(dayKey) ?? []
  const hours = Array.from({ length: 13 }, (_, i) => i + 8)
  return (
    <div className="space-y-0.5">
      {hours.map((h) => {
        const hourStart = new Date(cursor)
        hourStart.setHours(h, 0, 0, 0)
        const hourEnd = new Date(cursor)
        hourEnd.setHours(h + 1, 0, 0, 0)
        const inHour = appts.filter((a) => a.startTime < hourEnd && a.endTime > hourStart)
        return (
          <div key={h} className="flex gap-2 min-h-[44px] border-t first:border-t-0 py-1">
            <div className="w-16 text-xs text-muted-foreground pt-0.5">{format(hourStart, "h a")}</div>
            <div className="flex-1 space-y-1">
              {inHour.map((a) => <ApptBlock key={a.id} a={a} />)}
            </div>
          </div>
        )
      })}
      {appts.length === 0 && <p className="text-center text-sm text-muted-foreground py-8">No appointments on this day.</p>}
    </div>
  )
}

function WeekView({ cursor, apptsByDay }: { cursor: Date; apptsByDay: Map<string, Appt[]> }) {
  const start = startOfWeek(cursor, { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i))
  return (
    <div className="grid grid-cols-1 md:grid-cols-7 gap-2">
      {days.map((d) => {
        const dayKey = format(d, "yyyy-MM-dd")
        const appts = apptsByDay.get(dayKey) ?? []
        return (
          <div key={dayKey} className={cn("rounded-md border min-h-[180px]", isToday(d) && "border-primary bg-primary/5")}>
            <div className="px-2 py-1 border-b text-xs">
              <span className="text-muted-foreground uppercase">{format(d, "EEE")}</span>
              <span className={cn("ml-1 font-medium", isToday(d) && "text-primary")}>{format(d, "d")}</span>
            </div>
            <div className="p-1 space-y-1 max-h-64 overflow-y-auto">
              {appts.map((a) => <ApptBlock key={a.id} a={a} compact />)}
              {appts.length === 0 && <p className="text-[10px] text-muted-foreground text-center py-2">—</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function MonthView({ cursor, apptsByDay, onPickDay }: { cursor: Date; apptsByDay: Map<string, Appt[]>; onPickDay: (d: Date) => void }) {
  const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 })
  const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 })
  const days = eachDayOfInterval({ start, end })
  return (
    <div>
      <div className="grid grid-cols-7 mb-1">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="text-xs text-muted-foreground uppercase text-center py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const dayKey = format(d, "yyyy-MM-dd")
          const appts = apptsByDay.get(dayKey) ?? []
          const inMonth = isSameMonth(d, cursor)
          return (
            <button
              key={dayKey}
              onClick={() => onPickDay(d)}
              className={cn(
                "aspect-square sm:min-h-[88px] p-1 rounded border text-left align-top hover:bg-muted/50 transition-colors",
                !inMonth && "opacity-40",
                isToday(d) && "border-primary bg-primary/5",
              )}
            >
              <div className="text-xs text-muted-foreground">{format(d, "d")}</div>
              <div className="space-y-0.5 mt-1">
                {appts.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className="text-[10px] truncate px-1 py-0.5 rounded text-white"
                    style={{ background: a.service.color }}
                    title={`${a.service.name} · ${a.customer.firstName} ${a.customer.lastName} · ${format(a.startTime, "h:mm a")}`}
                  >
                    {format(a.startTime, "h:mm")} {a.service.name}
                  </div>
                ))}
                {appts.length > 3 && <div className="text-[10px] text-muted-foreground">+{appts.length - 3} more</div>}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
