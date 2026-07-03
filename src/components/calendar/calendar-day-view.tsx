"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { format, isToday, startOfDay } from "date-fns"
import { Check, Clock, AlertTriangle, Globe, ChevronDown, Calendar } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn, getTextColorForBg } from "@/lib/utils"
import { useState } from "react"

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
}

const HOUR_HEIGHT = 72

function hasConflict(a: Appt, appointments: Appt[]): boolean {
  if (!a.staff) return false
  return appointments.some(x => 
    x.id !== a.id &&
    x.status !== "cancelled" &&
    x.staff?.id === a.staff?.id &&
    x.startTime < a.endTime &&
    x.endTime > a.startTime
  )
}

function isNonWorking(dayOfWeek: number, hour: number, workingHours: { dayOfWeek: number; startTime: string; endTime: string; isWorking: boolean }[]): boolean {
  const daySchedule = workingHours.find(w => w.dayOfWeek === dayOfWeek)
  if (!daySchedule) return false
  if (!daySchedule.isWorking) return true
  const startH = parseInt(daySchedule.startTime.split(":")[0])
  const endH = parseInt(daySchedule.endTime.split(":")[0])
  return hour < startH || hour >= endH
}

export function CalendarDayView({
  appointments,
  currentDate,
  timezone,
  workingHours = [],
  showAvailability = false,
}: {
  appointments: Appt[]
  currentDate: Date
  timezone?: string
  workingHours?: { dayOfWeek: number; startTime: string; endTime: string; isWorking: boolean }[]
  showAvailability?: boolean
}) {
  const router = useRouter()
  const [showAllHours, setShowAllHours] = useState(false)
  const now = new Date()

  // Find earliest and latest appointment hours
  let earliestHour = 8
  let latestHour = 20
  if (appointments.length > 0) {
    earliestHour = Math.min(...appointments.map(a => a.startTime.getHours())) - 1
    latestHour = Math.max(...appointments.map(a => a.endTime.getHours())) + 1
    earliestHour = Math.max(0, earliestHour)
    latestHour = Math.min(23, latestHour)
  }

  const startHour = showAllHours ? 8 : earliestHour
  const endHour = showAllHours ? 20 : latestHour
  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => i + startHour)

  const showTimeIndicator = now.getHours() >= startHour && now.getHours() <= endHour && isToday(currentDate)
  const timeIndicatorTop = ((now.getHours() - startHour) + now.getMinutes() / 60) * HOUR_HEIGHT

  const tzLabel = timezone
    ? Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "short" })
        .formatToParts(new Date())
        .find(p => p.type === "timeZoneName")?.value ?? timezone
    : format(now, "zzz")

  const sortedAppts = [...appointments].sort((a, b) => a.startTime.getTime() - b.startTime.getTime())

  async function handleReschedule(apptId: string, newStart: Date) {
    try {
      const appt = appointments.find(x => x.id === apptId)
      if (!appt) return
      
      const durationMs = appt.endTime.getTime() - appt.startTime.getTime()
      const newEnd = new Date(newStart.getTime() + durationMs)
      
      const res = await fetch(`/api/appointments/${apptId}/reschedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startTime: newStart.toISOString(),
          endTime: newEnd.toISOString(),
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
    <div className="flex flex-col h-full p-4">
      {/* Header with timezone */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold">{format(currentDate, "EEEE, MMMM d, yyyy")}</h2>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-sm text-muted-foreground">
              {sortedAppts.length} appointment{sortedAppts.length !== 1 ? "s" : ""}
              {sortedAppts.length > 0 && (
                <span className="ml-1">
                  - {format(sortedAppts[0].startTime, "h:mm a")} - {format(sortedAppts[sortedAppts.length - 1].endTime, "h:mm a")}
                </span>
              )}
            </p>
            <span className="text-muted-foreground/40">/</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Globe className="w-3 h-3" />
              {tzLabel}
            </span>
          </div>
        </div>
      </div>

      {sortedAppts.length === 0 ? (
        <Card className="shadow-premium flex-1 flex items-center justify-center">
          <CardContent className="py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Calendar className="w-8 h-8 text-primary/40" />
            </div>
            <h3 className="font-semibold text-lg mb-1">No appointments on this day</h3>
            <p className="text-sm text-muted-foreground mb-4">Schedule a new appointment to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-premium flex-1 overflow-hidden">
          <CardContent className="p-0">
            <div className="relative overflow-auto scrollbar-premium" style={{ maxHeight: "calc(100vh - 15rem)" }}>
              <div className="grid grid-cols-[64px_1fr] relative min-w-[300px]">
                {/* Time labels */}
                <div className="relative border-r bg-muted/5 z-10">
                  {hours.map((h) => {
                    const hourStart = new Date(currentDate)
                    hourStart.setHours(h, 0, 0, 0)
                    const isCurrentHour = isToday(currentDate) && now.getHours() === h
                    return (
                      <div
                        key={h}
                        className="pr-3 text-right pt-1.5"
                        style={{ height: HOUR_HEIGHT }}
                      >
                        <div className={cn("text-xs font-medium tabular-nums", isCurrentHour ? "text-primary font-bold" : "text-muted-foreground")}>
                          {format(hourStart, "h:mm")}
                        </div>
                        <div className={cn("text-[9px] uppercase", isCurrentHour ? "text-primary/70" : "text-muted-foreground/60")}>
                          {format(hourStart, "a")}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* Day column */}
                <div className="relative">
                  {/* Hour lines / Drop targets */}
                  {hours.map((h) => {
                    const dayOfWeek = currentDate.getDay()
                    const isNonWorkingHour = showAvailability && isNonWorking(dayOfWeek, h, workingHours)
                    return (
                      <div
                        key={h}
                        className={cn(
                          "border-t border-border/40 first:border-t-0 relative hover:bg-primary/[0.01]",
                          isNonWorkingHour && "bg-muted/10 opacity-70"
                        )}
                        style={{
                          height: HOUR_HEIGHT,
                          ...(isNonWorkingHour
                            ? { backgroundImage: "repeating-linear-gradient(45deg, var(--border) 0px, var(--border) 1px, transparent 1px, transparent 8px)" }
                            : {})
                        }}
                        onDragOver={(e) => {
                          e.preventDefault()
                        }}
                        onDrop={(e) => {
                          e.preventDefault()
                          const apptId = e.dataTransfer.getData("text/plain")
                          if (!apptId) return
                          const newStart = new Date(currentDate)
                          newStart.setHours(h, 0, 0, 0)
                          handleReschedule(apptId, newStart)
                        }}
                      />
                    )
                  })}

                  {/* Current time indicator */}
                  {showTimeIndicator && (
                    <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: timeIndicatorTop }}>
                      <div className="relative">
                        <div className="absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full bg-red-500 shadow-sm" />
                        <div className="h-0.5 bg-red-500" />
                        <span className="absolute right-2 -top-2.5 text-[9px] font-bold text-red-500 bg-background px-1 rounded">
                          {format(now, "h:mm a")}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Appointments */}
                  {sortedAppts.map((a) => {
                    const top = ((a.startTime.getHours() - startHour) + a.startTime.getMinutes() / 60) * HOUR_HEIGHT
                    const height = Math.max(((a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000) / 60) * HOUR_HEIGHT, 26)
                    const isShort = height < 40
                    const textColor = getTextColorForBg(a.service.color)
                    const conflict = hasConflict(a, appointments)

                    return (
                      <div
                        key={a.id}
                        className="absolute left-1.5 right-1.5 z-10"
                        style={{ top, height }}
                      >
                        <Link
                          href={`/appointments/${a.id}`}
                          draggable={true}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", a.id)
                            e.dataTransfer.effectAllowed = "move"
                          }}
                          className={cn(
                            "block h-full rounded-lg overflow-hidden hover:shadow-lg transition-all hover:z-20 border border-transparent",
                            conflict && "border-red-500 ring-2 ring-red-500/40"
                          )}
                          style={{ background: a.service.color, color: textColor }}
                        >
                          {isShort ? (
                            <div className="p-1 h-full flex items-center gap-1.5 text-[9px] leading-none truncate w-full">
                              <span className="font-bold shrink-0">{format(a.startTime, "h:mm")}</span>
                              <span className="opacity-60 shrink-0">|</span>
                              <span className="font-semibold uppercase truncate shrink min-w-0">{a.service.name}</span>
                              <span className="opacity-60 shrink-0">|</span>
                              <span className="truncate shrink min-w-0">{a.customer.firstName} {a.customer.lastName}</span>
                              <div className="ml-auto shrink-0 flex items-center gap-1">
                                {conflict && <AlertTriangle className="w-2.5 h-2.5 text-red-500" />}
                                {a.status === "confirmed" && <Check className="w-2.5 h-2.5" />}
                                {a.status === "pending" && <Clock className="w-2.5 h-2.5" />}
                              </div>
                            </div>
                          ) : (
                            <div className="p-2 h-full flex flex-col justify-between">
                              <div>
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-bold text-[11px] tabular-nums whitespace-nowrap">
                                    {format(a.startTime, "h:mm")} - {format(a.endTime, "h:mm a")}
                                  </span>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    {conflict && <AlertTriangle className="w-2.5 h-2.5 text-red-300 animate-pulse" />}
                                    {a.status === "confirmed" && <Check className="w-3 h-3" />}
                                    {a.status === "pending" && <Clock className="w-3 h-3" />}
                                  </div>
                                </div>
                                <div className="font-semibold text-[11px] truncate leading-tight mt-0.5">{a.service.name}</div>
                                <div className="text-[10px] opacity-90 truncate leading-tight mt-0.5">
                                  {a.customer.firstName} {a.customer.lastName}
                                </div>
                              </div>
                              <div className="flex items-center justify-between gap-1 mt-auto pt-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {a.staff && (
                                    <span className="text-[9px] opacity-80 truncate flex items-center gap-0.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60" />
                                      {a.staff.name}
                                    </span>
                                  )}
                                  {a.isFirstTime && (
                                    <span className="text-[8px] px-1 py-0 rounded bg-white/20 font-bold uppercase shrink-0">New</span>
                                  )}
                                </div>
                                <div className="flex shrink-0 items-center gap-0.5 text-[8px] opacity-90">
                                  <span className="rounded bg-white/20 px-1" title="SMS reminders pending">SMS</span>
                                  <span className="rounded bg-white/20 px-1" title="Synced with Google Calendar">Sync</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </Link>

                        {/* Resize handle */}
                        <div
                          className="absolute bottom-0 left-0 right-0 h-1.5 cursor-ns-resize hover:bg-black/20 z-30 transition-colors"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            const startY = e.clientY

                            const handleMouseMove = (moveEvent: MouseEvent) => {
                            }

                            const handleMouseUp = async (upEvent: MouseEvent) => {
                              document.removeEventListener("mousemove", handleMouseMove)
                              document.removeEventListener("mouseup", handleMouseUp)
                              const deltaY = upEvent.clientY - startY
                              const minDeltaMins = Math.round((deltaY / HOUR_HEIGHT) * 60)
                              const roundedMins = Math.round(minDeltaMins / 15) * 15
                              const currentDurationMins = (a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000)
                              const newDurationMins = Math.max(15, currentDurationMins + roundedMins)
                              const newEnd = new Date(a.startTime.getTime() + newDurationMins * 60 * 1000)

                              try {
                                const res = await fetch(`/api/appointments/${a.id}/reschedule`, {
                                  method: "PUT",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ endTime: newEnd.toISOString() }),
                                })
                                if (res.ok) router.refresh()
                              } catch (err) {
                                console.error(err)
                              }
                            }

                            document.addEventListener("mousemove", handleMouseMove)
                            document.addEventListener("mouseup", handleMouseUp)
                          }}
                        />
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
            {/* Show full day toggle */}
            {!showAllHours && sortedAppts.length > 0 && (
              <button
                onClick={() => setShowAllHours(true)}
                className="w-full py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors flex items-center justify-center gap-1 border-t cursor-pointer"
              >
                Show full day (8 AM - 8 PM)
                <ChevronDown className="w-3 h-3" />
              </button>
            )}
            {showAllHours && (
              <button
                onClick={() => setShowAllHours(false)}
                className="w-full py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors flex items-center justify-center gap-1 border-t cursor-pointer"
              >
                Collapse to appointment hours
                <ChevronDown className="w-3 h-3 rotate-180" />
              </button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
