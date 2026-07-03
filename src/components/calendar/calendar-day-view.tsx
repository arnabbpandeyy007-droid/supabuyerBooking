"use client"

import Link from "next/link"
import { format, isToday, addHours, startOfDay } from "date-fns"
import { Check, Clock, AlertTriangle, Globe, ChevronDown } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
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

export function CalendarDayView({
  appointments,
  currentDate,
  timezone,
}: {
  appointments: Appt[]
  currentDate: Date
  timezone?: string
}) {
  const [showAllHours, setShowAllHours] = useState(false)

  // Determine the hour range based on appointments (not fixed 8am-8pm)
  const now = new Date()
  const dayStart = startOfDay(currentDate)

  // Find earliest and latest appointment hours
  let earliestHour = 8
  let latestHour = 20
  if (appointments.length > 0) {
    earliestHour = Math.min(...appointments.map(a => a.startTime.getHours())) - 1
    latestHour = Math.max(...appointments.map(a => a.endTime.getHours())) + 1
    earliestHour = Math.max(0, earliestHour)
    latestHour = Math.min(23, latestHour)
  }

  // If showing all hours, use 8am-8pm; otherwise use the appointment range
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

  // Sort appointments by start time
  const sortedAppts = [...appointments].sort((a, b) => a.startTime.getTime() - b.startTime.getTime())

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
                  · {format(sortedAppts[0].startTime, "h:mm a")} – {format(sortedAppts[sortedAppts.length - 1].endTime, "h:mm a")}
                </span>
              )}
            </p>
            <span className="text-muted-foreground/40">•</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Globe className="w-3 h-3" />
              {tzLabel}
            </span>
          </div>
        </div>
      </div>

      {sortedAppts.length === 0 ? (
        /* Empty state */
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
            <div className="relative">
              {hours.map((h) => {
                const hourStart = new Date(currentDate)
                hourStart.setHours(h, 0, 0, 0)
                const hourEnd = new Date(currentDate)
                hourEnd.setHours(h + 1, 0, 0, 0)
                const inHour = sortedAppts.filter(a => a.startTime < hourEnd && a.endTime > hourStart)
                const isCurrentHour = isToday(currentDate) && now.getHours() === h
                return (
                  <div
                    key={h}
                    className={cn(
                      "flex border-t first:border-t-0 transition-colors",
                      isCurrentHour ? "bg-primary/[0.03]" : "hover:bg-muted/20"
                    )}
                    style={{ height: HOUR_HEIGHT }}
                  >
                    {/* Time label */}
                    <div className="w-16 shrink-0 pt-1.5 pr-3 text-right border-r">
                      <div className={cn("text-xs font-medium tabular-nums", isCurrentHour ? "text-primary" : "text-muted-foreground")}>
                        {format(hourStart, "h:mm")}
                      </div>
                      <div className={cn("text-[10px] uppercase", isCurrentHour ? "text-primary/70" : "text-muted-foreground/60")}>
                        {format(hourStart, "a")}
                      </div>
                    </div>
                    {/* Appointment slot */}
                    <div className="flex-1 relative p-1">
                      {inHour.map((a) => {
                        // Calculate position within this hour
                        const apptStartInHour = a.startTime.getHours() === h
                          ? a.startTime.getMinutes() / 60
                          : 0
                        const apptEndInHour = a.endTime.getHours() === h + 1 || a.endTime.getHours() < h
                          ? 1
                          : (a.endTime.getMinutes() / 60)
                        const apptDurationInHour = apptEndInHour - apptStartInHour
                        const top = apptStartInHour * HOUR_HEIGHT
                        const height = Math.max(apptDurationInHour * HOUR_HEIGHT - 4, 40) // min 40px
                        const isShort = height < 56

                        return (
                          <Link
                            key={a.id + '-' + h}
                            href={`/appointments/${a.id}`}
                            className="absolute left-1 right-1 rounded-lg text-white overflow-hidden hover:shadow-lg transition-all hover:z-20 block"
                            style={{ top, height, background: a.service.color }}
                          >
                            <div className="p-2 h-full flex flex-col">
                              {/* Time range — single line, no overlap */}
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-bold text-[11px] tabular-nums whitespace-nowrap">
                                  {format(a.startTime, "h:mm")}–{format(a.endTime, "h:mm a")}
                                </span>
                                <div className="flex items-center gap-0.5 shrink-0">
                                  {a.status === "confirmed" && <Check className="w-3 h-3" />}
                                  {a.status === "pending" && <Clock className="w-3 h-3" />}
                                  {a.status === "no_show" && <AlertTriangle className="w-3 h-3" />}
                                </div>
                              </div>
                              {/* Service name */}
                              <div className="font-semibold text-[11px] truncate leading-tight mt-0.5">{a.service.name}</div>
                              {/* Customer name */}
                              {!isShort && (
                                <div className="text-[10px] opacity-90 truncate leading-tight mt-0.5">
                                  {a.customer.firstName} {a.customer.lastName}
                                </div>
                              )}
                              {/* Staff + badges at bottom */}
                              {!isShort && (
                                <div className="flex items-center gap-1 mt-auto pt-0.5 flex-wrap">
                                  {a.staff && (
                                    <span className="text-[9px] opacity-80 truncate flex items-center gap-0.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-white/60" />
                                      {a.staff.name}
                                    </span>
                                  )}
                                  {a.isFirstTime && (
                                    <span className="text-[8px] px-1 py-0 rounded bg-white/25 font-bold uppercase shrink-0">New</span>
                                  )}
                                  {a.paymentStatus === "paid" && (
                                    <span className="text-[8px] px-1 py-0 rounded bg-white/25 font-bold shrink-0">✓ Paid</span>
                                  )}
                                </div>
                              )}
                              {/* For very short blocks, show minimal info */}
                              {isShort && (
                                <div className="text-[9px] opacity-90 truncate leading-tight">
                                  {a.customer.firstName} {a.customer.lastName}
                                </div>
                              )}
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
              {/* Current time indicator */}
              {showTimeIndicator && (
                <div className="absolute left-16 right-0 z-20 pointer-events-none" style={{ top: timeIndicatorTop }}>
                  <div className="relative">
                    <div className="absolute -left-1 -top-1.5 w-3 h-3 rounded-full bg-red-500 shadow-sm" />
                    <div className="h-0.5 bg-red-500" />
                    <span className="absolute right-0 -top-2.5 text-[9px] font-bold text-red-500 bg-background px-1 rounded">
                      {format(now, "h:mm a")}
                    </span>
                  </div>
                </div>
              )}
            </div>
            {/* Show full day toggle */}
            {!showAllHours && sortedAppts.length > 0 && (
              <button
                onClick={() => setShowAllHours(true)}
                className="w-full py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors flex items-center justify-center gap-1 border-t"
              >
                Show full day (8 AM – 8 PM)
                <ChevronDown className="w-3 h-3" />
              </button>
            )}
            {showAllHours && (
              <button
                onClick={() => setShowAllHours(false)}
                className="w-full py-2 text-xs text-muted-foreground hover:text-foreground hover:bg-muted/30 transition-colors flex items-center justify-center gap-1 border-t"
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

// Import Calendar icon for empty state
import { Calendar } from "lucide-react"
