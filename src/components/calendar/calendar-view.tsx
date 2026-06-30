"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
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
} from "date-fns"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react"
import { cn } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  service: { name: string; color: string; durationMin: number }
  staff: { id: string; name: string; color: string } | null
  customer: { firstName: string; lastName: string }
}

const STATUS_DOT: Record<string, string> = {
  pending: "ring-amber-500",
  confirmed: "ring-emerald-500",
  completed: "ring-blue-500",
  no_show: "ring-red-500",
}

export function CalendarView({
  appointments,
  initialView,
  initialDate,
}: {
  appointments: Appt[]
  staff: { id: string; name: string; color: string }[]
  initialView: "day" | "week" | "month"
  initialDate: Date
}) {
  const router = useRouter()
  const [view, setView] = useState<"day" | "week" | "month">(initialView)
  const [cursor, setCursor] = useState<Date>(initialDate)

  const apptsByDay = useMemo(() => {
    const map = new Map<string, Appt[]>()
    for (const a of appointments) {
      const key = format(a.startTime, "yyyy-MM-dd")
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(a)
    }
    return map
  }, [appointments])

  function navigate(direction: "prev" | "next" | "today") {
    if (direction === "today") {
      setCursor(new Date())
      return
    }
    const delta = direction === "next" ? 1 : -1
    if (view === "day") setCursor((d) => addDays(d, delta))
    else if (view === "week") setCursor((d) => addDays(d, delta * 7))
    else setCursor((d) => addMonths(d, delta))
  }

  function changeView(v: "day" | "week" | "month") {
    setView(v)
    const params = new URLSearchParams()
    params.set("view", v)
    params.set("date", format(cursor, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
  }

  function changeDate(d: Date) {
    setCursor(d)
    const params = new URLSearchParams()
    params.set("view", view)
    params.set("date", format(d, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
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

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("today")}>Today</Button>
          <Button variant="ghost" size="icon" onClick={() => navigate("prev")}><ChevronLeft className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => navigate("next")}><ChevronRight className="w-4 h-4" /></Button>
          <h2 className="text-lg font-semibold ml-1">{headerLabel}</h2>
        </div>
        <div className="inline-flex rounded-md border overflow-hidden">
          {(["day", "week", "month"] as const).map((v) => (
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

      <Card>
        <CardContent className="p-2 sm:p-4">
          {view === "day" && <DayView cursor={cursor} apptsByDay={apptsByDay} />}
          {view === "week" && <WeekView cursor={cursor} apptsByDay={apptsByDay} />}
          {view === "month" && <MonthView cursor={cursor} apptsByDay={apptsByDay} onPickDay={(d) => { setView("day"); changeDate(d) }} />}
        </CardContent>
      </Card>
    </div>
  )
}

function ApptBlock({ a, compact }: { a: Appt; compact?: boolean }) {
  return (
    <Link
      href={`/appointments/${a.id}`}
      className="block rounded text-[11px] px-1.5 py-0.5 hover:opacity-80 transition-opacity text-white whitespace-nowrap overflow-hidden text-ellipsis"
      style={{ background: a.service.color }}
      title={`${a.service.name} · ${a.customer.firstName} ${a.customer.lastName} · ${format(a.startTime, "h:mm a")}`}
    >
      <span className="font-medium">{format(a.startTime, "h:mm")} </span>
      {compact ? a.customer.firstName : a.service.name}
    </Link>
  )
}

function DayView({ cursor, apptsByDay }: { cursor: Date; apptsByDay: Map<string, Appt[]> }) {
  const dayKey = format(cursor, "yyyy-MM-dd")
  const appts = apptsByDay.get(dayKey) ?? []
  // Render hour grid 8am - 8pm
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
            <div className="w-16 text-xs text-muted-foreground pt-0.5">
              {format(hourStart, "h a")}
            </div>
            <div className="flex-1 space-y-1">
              {inHour.map((a) => <ApptBlock key={a.id} a={a} />)}
            </div>
          </div>
        )
      })}
      {appts.length === 0 && (
        <p className="text-center text-sm text-muted-foreground py-8">No appointments on this day.</p>
      )}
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
