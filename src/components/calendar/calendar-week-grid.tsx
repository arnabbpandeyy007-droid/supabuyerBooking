"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format, startOfWeek, addDays, isToday, isSameDay } from "date-fns"
import { Check, Clock, AlertTriangle } from "lucide-react"
import { cn, getTextColorForBg } from "@/lib/utils"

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

const HOUR_HEIGHT = 56 // px per hour

function getTopForTime(date: Date, startHour: number): number {
  const h = date.getHours() - startHour
  const m = date.getMinutes()
  return (h + m / 60) * HOUR_HEIGHT
}

function getHeightForDuration(start: Date, end: Date): number {
  const mins = (end.getTime() - start.getTime()) / (60 * 1000)
  return Math.max((mins / 60) * HOUR_HEIGHT, 26)
}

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

export function CalendarWeekGrid({
  appointments,
  currentDate,
  workingHours = [],
  showAvailability = false,
}: {
  appointments: Appt[]
  currentDate: Date
  workingHours?: { dayOfWeek: number; startTime: string; endTime: string; isWorking: boolean }[]
  showAvailability?: boolean
}) {
  const router = useRouter()
  const [hovered, setHovered] = useState<string | null>(null)
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

  // Determine dynamic hours range based on appointments
  let startHour = 8
  let endHour = 20
  if (appointments.length > 0) {
    const hours = appointments.map(a => a.startTime.getHours())
    const endHours = appointments.map(a => a.endTime.getHours())
    const minHour = Math.min(...hours) - 1
    const maxHour = Math.max(...endHours) + 1
    
    startHour = Math.max(0, Math.min(8, minHour))
    endHour = Math.min(23, Math.max(20, maxHour))
  }

  const hours = Array.from({ length: endHour - startHour + 1 }, (_, i) => i + startHour)

  // Group by day
  const apptsByDay = new Map<string, Appt[]>()
  for (const a of appointments) {
    const key = format(a.startTime, "yyyy-MM-dd")
    if (!apptsByDay.has(key)) apptsByDay.set(key, [])
    apptsByDay.get(key)!.push(a)
  }

  // Current time indicator
  const now = new Date()
  const showTimeIndicator = hours.some(h => now.getHours() === h) || (now.getHours() >= startHour && now.getHours() <= endHour)
  const timeIndicatorTop = ((now.getHours() - startHour) + now.getMinutes() / 60) * HOUR_HEIGHT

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
    <div className="flex flex-col h-full overflow-hidden">
      {/* Combined scroll viewport for synchronized horizontal/vertical scrolling with sticky day headers */}
      <div className="flex-1 overflow-auto scrollbar-premium relative" style={{ maxHeight: "calc(100vh - 15rem)" }}>
        <div className="min-w-[700px] relative">
          
          {/* Sticky Day Headers */}
          <div className="grid grid-cols-[50px_repeat(7,minmax(80px,1fr))] border-b sticky top-0 bg-background/95 backdrop-blur-md z-30">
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

          {/* Time grid + day columns */}
          <div className="grid grid-cols-[50px_repeat(7,minmax(80px,1fr))] relative">
            {/* Time labels */}
            <div className="relative border-r bg-muted/5 z-10">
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
                  {/* Hour lines / Cells drop targets */}
                  {hours.map((h) => {
                    const dayOfWeek = day.getDay()
                    const isNonWorkingHour = showAvailability && isNonWorking(dayOfWeek, h, workingHours)
                    return (
                      <div
                        key={h}
                        className={cn(
                          "border-t border-border/40 relative hover:bg-primary/[0.01]",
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
                          const newStart = new Date(day)
                          newStart.setHours(h, 0, 0, 0)
                          handleReschedule(apptId, newStart)
                        }}
                      />
                    )
                  })}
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
                    <WeekApptCard
                      key={a.id}
                      a={a}
                      startHour={startHour}
                      conflict={hasConflict(a, appointments)}
                      hovered={hovered === a.id}
                      onHover={setHovered}
                    />
                  ))}
                </div>
              )
            })}
          </div>

        </div>
      </div>
    </div>
  )
}

function WeekApptCard({
  a,
  startHour,
  conflict,
  hovered,
  onHover,
}: {
  a: Appt
  startHour: number
  conflict: boolean
  hovered: boolean
  onHover: (id: string | null) => void
}) {
  const router = useRouter()
  const top = getTopForTime(a.startTime, startHour)
  const height = getHeightForDuration(a.startTime, a.endTime)
  const isShort = height < 40
  const textColor = getTextColorForBg(a.service.color)

  return (
    <div
      className="absolute left-0.5 right-0.5 z-10"
      style={{ top, height }}
      onMouseEnter={() => onHover(a.id)}
      onMouseLeave={() => onHover(null)}
    >
      <Link
        href={`/appointments/${a.id}`}
        draggable={true}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", a.id)
          e.dataTransfer.effectAllowed = "move"
        }}
        className={cn(
          "block h-full rounded-lg p-1.5 overflow-hidden transition-all hover:shadow-lg hover:z-30 hover:scale-[1.02] border border-transparent",
          conflict && "border-red-500 ring-2 ring-red-500/40"
        )}
        style={{ background: a.service.color, color: textColor }}
      >
        {isShort ? (
          <div className="flex items-center gap-1 text-[9px] leading-none truncate w-full h-full">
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
          <div className="flex flex-col h-full justify-between relative">
            <div>
              <div className="flex items-start justify-between gap-1">
                <span className="font-bold truncate">{format(a.startTime, "h:mm")}</span>
                <div className="flex items-center gap-0.5 shrink-0">
                  {conflict && <AlertTriangle className="w-2.5 h-2.5 text-red-300 animate-pulse" />}
                  {a.status === "confirmed" && <Check className="w-2.5 h-2.5" />}
                  {a.status === "pending" && <Clock className="w-2.5 h-2.5" />}
                </div>
              </div>
              <div className="font-semibold uppercase text-[9px] tracking-tight truncate">{a.service.name}</div>
              <div className="truncate opacity-90 text-[9px]">{a.customer.firstName} {a.customer.lastName}</div>
            </div>
            {/* Sync and tags */}
            <div className="flex items-center justify-between gap-1 mt-auto pt-0.5">
              <div className="flex gap-1 shrink-0">
                {a.isFirstTime && (
                  <span className="text-[8px] px-1 py-0 rounded bg-white/20 font-bold uppercase">First</span>
                )}
                {a.customerNoShowCount >= 2 && (
                  <span className="text-[8px] px-1 py-0 rounded bg-white/20 font-bold uppercase">VIP</span>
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
          const initialHeight = height

          const handleMouseMove = (moveEvent: MouseEvent) => {
            // Visual drag update feedback can be ignored as mouseUp completes snap recalculations.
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

      {/* Hover preview */}
      {hovered && (
        <div className="absolute z-40 left-full top-0 ml-2 w-56 bg-popover border rounded-xl shadow-premium-lg p-3 text-xs text-popover-foreground">
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="font-semibold text-sm">{a.service.name}</div>
            <span className="w-2 h-2 rounded-full shrink-0 mt-1" style={{ background: a.service.color }} />
          </div>
          {conflict && (
            <div className="text-[10px] text-red-500 font-medium bg-red-500/10 p-1.5 rounded mb-2">
              Double booking conflict warning for this provider.
            </div>
          )}
          <div className="text-muted-foreground mb-2">
            {format(a.startTime, "EEE, MMM d 'at' h:mm a")} - {format(a.endTime, "h:mm a")}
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
          <div className="mt-2 border-t pt-2 text-[10px] text-muted-foreground">Click to open or drag to move.</div>
        </div>
      )}
    </div>
  )
}

