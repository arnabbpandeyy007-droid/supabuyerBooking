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
                <div key={h} className="flex border-t first:border-t-0" style={{ height: HOUR_HEIGHT }}>
                  <div className="w-16 text-xs text-muted-foreground pt-1 pr-3 text-right">
                    {format(hourStart, "h a")}
                  </div>
                  <div className="flex-1 relative border-l">
                    {inHour.map((a) => {
                      const top = Math.max(0, (a.startTime.getHours() - h + a.startTime.getMinutes() / 60) * HOUR_HEIGHT)
                      const height = Math.max(((a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000) / 60) * HOUR_HEIGHT, 24)
                      return (
                        <Link
                          key={a.id}
                          href={`/appointments/${a.id}`}
                          className="absolute left-1 right-1 rounded-lg text-white text-xs p-2 overflow-hidden hover:shadow-lg transition-all hover:scale-[1.01]"
                          style={{ top, height, background: a.service.color }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold">{format(a.startTime, "h:mm")}</span>
                            {a.status === "confirmed" && <Check className="w-3 h-3" />}
                            {a.status === "pending" && <Clock className="w-3 h-3" />}
                          </div>
                          <div className="font-semibold truncate">{a.service.name}</div>
                          <div className="truncate opacity-90">{a.customer.firstName} {a.customer.lastName}</div>
                          {a.isFirstTime && height > 50 && (
                            <span className="inline-block mt-0.5 text-[8px] px-1 rounded bg-white/20 font-bold uppercase">First-time</span>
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
              <div className="absolute left-16 right-0 z-20 pointer-events-none" style={{ top: timeIndicatorTop }}>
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
