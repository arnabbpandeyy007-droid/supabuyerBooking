"use client"

import Link from "next/link"
import { format, isToday } from "date-fns"
import { Check, Clock, AlertTriangle, Globe } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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
}

const START_HOUR = 8
const END_HOUR = 20
const HOUR_HEIGHT = 64

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  confirmed: { label: "Confirmed", cls: "bg-emerald-500/30" },
  pending: { label: "Pending", cls: "bg-amber-500/30" },
  completed: { label: "Done", cls: "bg-indigo-500/30" },
  cancelled: { label: "Cancelled", cls: "bg-gray-500/30" },
  no_show: { label: "No-show", cls: "bg-red-500/30" },
}

export function CalendarDayView({
  appointments,
  currentDate,
  timezone,
}: {
  appointments: Appt[]
  currentDate: Date
  timezone?: string
}) {
  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => i + START_HOUR)
  const now = new Date()
  const showTimeIndicator = now.getHours() >= START_HOUR && now.getHours() <= END_HOUR && isToday(currentDate)
  const timeIndicatorTop = ((now.getHours() - START_HOUR) + now.getMinutes() / 60) * HOUR_HEIGHT

  // Format timezone for display
  const tzLabel = timezone
    ? Intl.DateTimeFormat("en-US", { timeZone: timezone, timeZoneName: "short" })
        .formatToParts(new Date())
        .find(p => p.type === "timeZoneName")?.value ?? timezone
    : format(now, "zzz")

  return (
    <div className="flex flex-col h-full p-4">
      {/* Header with timezone */}
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold">{format(currentDate, "EEEE, MMMM d, yyyy")}</h2>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-sm text-muted-foreground">{appointments.length} appointment{appointments.length !== 1 ? "s" : ""}</p>
            <span className="text-muted-foreground/40">•</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Globe className="w-3 h-3" />
              {tzLabel}
            </span>
          </div>
        </div>
      </div>

      <Card className="shadow-premium flex-1 overflow-hidden">
        <CardContent className="p-0">
          <div className="relative">
            {hours.map((h) => {
              const hourStart = new Date(currentDate)
              hourStart.setHours(h, 0, 0, 0)
              const hourEnd = new Date(currentDate)
              hourEnd.setHours(h + 1, 0, 0, 0)
              const inHour = appointments.filter(a => a.startTime < hourEnd && a.endTime > hourStart)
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
                    <div className={cn("text-xs font-medium", isCurrentHour ? "text-primary" : "text-muted-foreground")}>
                      {format(hourStart, "h:mm")}
                    </div>
                    <div className={cn("text-[10px] uppercase", isCurrentHour ? "text-primary/70" : "text-muted-foreground/60")}>
                      {format(hourStart, "a")}
                    </div>
                  </div>
                  {/* Appointment slot */}
                  <div className="flex-1 relative p-1">
                    {inHour.map((a) => {
                      const startMin = a.startTime.getMinutes()
                      const durationMin = (a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000)
                      const top = (startMin / 60) * HOUR_HEIGHT
                      const height = Math.max((durationMin / 60) * HOUR_HEIGHT - 4, 32)
                      const isShort = height < 44
                      const statusInfo = STATUS_BADGE[a.status] ?? STATUS_BADGE.confirmed
                      return (
                        <Link
                          key={a.id}
                          href={`/appointments/${a.id}`}
                          className="absolute left-1 right-1 rounded-lg text-white overflow-hidden hover:shadow-lg transition-all hover:z-20 block group"
                          style={{ top, height, background: a.service.color }}
                        >
                          <div className="p-1.5 h-full flex flex-col">
                            {/* Top row: time + status icon */}
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-[11px] tabular-nums">
                                {format(a.startTime, "h:mm")}–{format(a.endTime, "h:mm a")}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {a.status === "confirmed" && <Check className="w-3 h-3" />}
                                {a.status === "pending" && <Clock className="w-3 h-3" />}
                                {a.status === "no_show" && <AlertTriangle className="w-3 h-3" />}
                              </div>
                            </div>
                            {/* Service name */}
                            <div className="font-semibold text-[11px] truncate leading-tight">{a.service.name}</div>
                            {/* Customer + staff */}
                            {!isShort && (
                              <div className="text-[10px] opacity-90 truncate leading-tight mt-0.5">
                                {a.customer.firstName} {a.customer.lastName}
                              </div>
                            )}
                            {/* Bottom row: staff + badges */}
                            {!isShort && (
                              <div className="flex items-center gap-1 mt-auto pt-0.5">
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
        </CardContent>
      </Card>
    </div>
  )
}
