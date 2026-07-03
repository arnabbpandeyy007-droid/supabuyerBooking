"use client"

import { useRouter } from "next/navigation"
import Link from "next/link"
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
} from "date-fns"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { CalendarX, Plus } from "lucide-react"
import { cn, getTextColorForBg } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  service: { name: string; color: string }
}

export function CalendarMonthView({
  appointments,
  services,
  initialDate,
  currentDate,
}: {
  appointments: Appt[]
  services: { id: string; name: string; color: string }[]
  initialDate: Date
  currentDate: Date
}) {
  const router = useRouter()
  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(currentDate)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 })
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 })
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd })

  // Group by day
  const apptsByDay = new Map<string, Appt[]>()
  for (const a of appointments) {
    const key = format(a.startTime, "yyyy-MM-dd")
    if (!apptsByDay.has(key)) apptsByDay.set(key, [])
    apptsByDay.get(key)!.push(a)
  }

  const hasAppts = appointments.length > 0

  function onDayClick(day: Date) {
    const params = new URLSearchParams()
    params.set("view", "day")
    params.set("date", format(day, "yyyy-MM-dd"))
    router.push(`/calendar?${params.toString()}`)
  }

  async function handleReschedule(apptId: string, newStart: Date) {
    try {
      const appt = appointments.find(x => x.id === apptId)
      if (!appt) return
      
      const durationMs = appt.endTime.getTime() - appt.startTime.getTime()
      
      const finalStart = new Date(newStart)
      finalStart.setHours(appt.startTime.getHours(), appt.startTime.getMinutes(), 0, 0)
      const finalEnd = new Date(finalStart.getTime() + durationMs)
      
      const res = await fetch(`/api/appointments/${apptId}/reschedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: finalStart.toISOString(),
          endTime: finalEnd.toISOString(),
        })
      })
      if (res.ok) {
        router.refresh()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to reschedule")
      }
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div className="bg-surface-container-lowest border border-surface-variant rounded-xl overflow-hidden shadow-sm">
      {/* Weekday headers */}
      <div className="grid grid-cols-7 border-b bg-muted/30">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="p-3 text-center text-[10px] font-semibold text-muted-foreground uppercase tracking-tight">{d}</div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-px bg-border/30">
        {days.map((day) => {
          const inMonth = isSameMonth(day, currentDate)
          const isTodayDate = isToday(day)
          const dayKey = format(day, "yyyy-MM-dd")
          const dayAppts = apptsByDay.get(dayKey) ?? []
          return (
            <button
              key={day.toISOString()}
              onClick={() => onDayClick(day)}
              onDragOver={(e) => {
                e.preventDefault()
              }}
              onDrop={(e) => {
                e.preventDefault()
                const apptId = e.dataTransfer.getData("text/plain")
                if (!apptId) return
                handleReschedule(apptId, day)
              }}
              className={cn(
                "min-h-[100px] p-2 flex flex-col gap-1 text-left bg-background hover:bg-muted/30 transition-colors cursor-pointer",
                !inMonth && "opacity-40",
              )}
            >
              <span className={cn(
                "text-xs font-bold",
                isTodayDate ? "bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center" : "text-foreground"
              )}>
                {format(day, "d")}
              </span>
              {dayAppts.slice(0, 3).map((a) => {
                const textColor = getTextColorForBg(a.service.color)
                return (
                  <div
                    key={a.id}
                    draggable={true}
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", a.id)
                      e.dataTransfer.effectAllowed = "move"
                    }}
                    className="text-[10px] px-1.5 py-0.5 w-full rounded text-left truncate font-medium border border-transparent cursor-grab active:cursor-grabbing hover:opacity-90"
                    style={{ background: a.service.color, color: textColor }}
                    onClick={(e) => { e.stopPropagation(); router.push(`/appointments/${a.id}`) }}
                  >
                    {format(a.startTime, "h:mm")} {a.service.name}
                  </div>
                )
              })}
              {dayAppts.length > 3 && (
                <span className="text-[10px] text-muted-foreground font-semibold pl-1">+{dayAppts.length - 3} more</span>
              )}
            </button>
          )
        })}
      </div>

      {/* Empty state overlay */}
      {!hasAppts && (
        <div className="flex items-center justify-center py-12">
          <div className="glass-card p-8 rounded-2xl shadow-lg flex flex-col items-center max-w-md text-center" style={{ background: "rgba(255,255,255,0.7)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.3)" }}>
            <div className="w-32 h-32 mb-4 relative">
              <div className="absolute inset-0 bg-primary/5 rounded-full animate-pulse" />
              <div className="w-full h-full rounded-full bg-primary/10 flex items-center justify-center">
                <CalendarX className="w-12 h-12 text-primary/40" />
              </div>
            </div>
            <h3 className="mb-2 text-xl font-bold">No appointments yet</h3>
            <p className="text-sm text-muted-foreground mb-6">
              Your schedule for {format(currentDate, "MMMM")} is looking pretty open. Start filling it up by inviting clients or manual booking.
            </p>
            <Button asChild size="lg" className="shadow-lg">
              <Link href="/appointments/new">
                <Plus className="w-4 h-4 mr-2" />
                Schedule First Meeting
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
