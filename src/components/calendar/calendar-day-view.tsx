"use client"

import Link from "next/link"
import { format, isToday } from "date-fns"
import { Check, Clock, AlertTriangle } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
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

export function CalendarDayView({
  appointments,
  currentDate,
}: {
  appointments: Appt[]
  currentDate: Date
}) {
  const hours = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => i + START_HOUR)
  const now = new Date()
  const showTimeIndicator = now.getHours() >= START_HOUR && now.getHours() <= END_HOUR && isToday(currentDate)
  const timeIndicatorTop = ((now.getHours() - START_HOUR) + now.getMinutes() / 60) * HOUR_HEIGHT

  // Group appointments by hour for proper rendering
  const apptsByHour = new Map<number, Appt[]>()
  for (const a of appointments) {
    const h = a.startTime.getHours()
    if (!apptsByHour.has(h)) apptsByHour.set(h, [])
    apptsByHour.get(h)!.push(a)
  }

  return (
    <div className="flex flex-col h-full p-4">
      <div className="mb-4">
        <h2 className="text-lg font-semibold">{format(currentDate, "EEEE, MMMM d")}</h2>
        <p className="text-sm text-muted-foreground">{appointments.length} appointment{appointments.length !== 1 ? "s" : ""}</p>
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
              return (
                <div key={h} className="flex border-t first:border-t-0 hover:bg-muted/20 transition-colors" style={{ height: HOUR_HEIGHT }}>
                  <div className="w-14 text-xs text-muted-foreground pt-1.5 pr-2 text-right shrink-0">
                    {format(hourStart, "h a")}
                  </div>
                  <div className="flex-1 relative border-l p-1">
                    {inHour.map((a) => {
                      const startMin = a.startTime.getMinutes()
                      const durationMin = (a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000)
                      const top = (startMin / 60) * HOUR_HEIGHT
                      const height = Math.max((durationMin / 60) * HOUR_HEIGHT - 4, 28)
                      const isShort = height < 40
                      return (
                        <Link
                          key={a.id}
                          href={`/appointments/${a.id}`}
                          className="absolute left-1 right-1 rounded-lg text-white text-xs p-1.5 overflow-hidden hover:shadow-lg transition-all hover:z-20 block"
                          style={{ top, height, background: a.service.color }}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-[11px]">{format(a.startTime, "h:mm")}</span>
                            <div className="flex items-center gap-0.5">
                              {a.status === "confirmed" && <Check className="w-3 h-3 shrink-0" />}
                              {a.status === "pending" && <Clock className="w-3 h-3 shrink-0" />}
                              {a.status === "no_show" && <AlertTriangle className="w-3 h-3 shrink-0" />}
                            </div>
                          </div>
                          <div className="font-semibold text-[11px] truncate leading-tight">{a.service.name}</div>
                          {!isShort && (
                            <div className="text-[10px] opacity-90 truncate leading-tight">
                              {a.customer.firstName} {a.customer.lastName}
                              {a.staff ? ` · ${a.staff.name}` : ""}
                            </div>
                          )}
                          {!isShort && a.isFirstTime && (
                            <span className="inline-block mt-0.5 text-[8px] px-1 py-0 rounded bg-white/25 font-bold uppercase">First-time</span>
                          )}
                        </Link>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            {/* Current time indicator */}
            {showTimeIndicator && (
              <div className="absolute left-14 right-0 z-20 pointer-events-none" style={{ top: timeIndicatorTop }}>
                <div className="relative">
                  <div className="absolute -left-1 -top-1.5 w-3 h-3 rounded-full bg-red-500" />
                  <div className="h-0.5 bg-red-500" />
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
