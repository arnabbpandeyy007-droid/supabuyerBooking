"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { format, isToday } from "date-fns"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Check, Clock, ChevronRight } from "lucide-react"
import { cn, getTextColorForBg } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  service: { name: string; color: string; durationMin: number }
  staff: { id: string; name: string; color: string } | null
  customer: { firstName: string; lastName: string }
  isFirstTime: boolean
}

type Staff = { id: string; name: string; color: string }

const HOUR_HEIGHT = 52

function isStaffNonWorking(
  staffId: string,
  dayOfWeek: number,
  hour: number,
  workingHours: { dayOfWeek: number; startTime: string; endTime: string; isWorking: boolean; staffId: string | null }[]
): boolean {
  let schedule = workingHours.find(w => w.staffId === staffId && w.dayOfWeek === dayOfWeek)
  if (!schedule) {
    schedule = workingHours.find(w => !w.staffId && w.dayOfWeek === dayOfWeek)
  }
  if (!schedule) return false
  if (!schedule.isWorking) return true
  const startH = parseInt(schedule.startTime.split(":")[0])
  const endH = parseInt(schedule.endTime.split(":")[0])
  return hour < startH || hour >= endH
}

export function CalendarStaffView({
  appointments,
  staff,
  currentDate,
  currency,
  workingHours = [],
  showAvailability = false,
}: {
  appointments: Appt[]
  staff: Staff[]
  currentDate: Date
  currency: string
  workingHours?: { dayOfWeek: number; startTime: string; endTime: string; isWorking: boolean; staffId: string | null }[]
  showAvailability?: boolean
}) {
  const router = useRouter()
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(interval)
  }, [])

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

  // Group by staff
  const apptsByStaff = new Map<string, Appt[]>()
  for (const a of appointments) {
    if (!a.staff) continue
    const key = a.staff.id
    if (!apptsByStaff.has(key)) apptsByStaff.set(key, [])
    apptsByStaff.get(key)!.push(a)
  }

  // Summary stats
  const confirmed = appointments.filter(a => a.status === "confirmed").length
  const pending = appointments.filter(a => a.status === "pending").length
  const completed = appointments.filter(a => a.status === "completed").length
  const total = appointments.length

  // Capacity per staff (booked hours / available hours)
  const availableHours = endHour - startHour
  const capacityByStaff = staff.map(s => {
    const appts = apptsByStaff.get(s.id) ?? []
    const bookedMins = appts.reduce((sum, a) => sum + (a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000), 0)
    const pct = availableHours > 0 ? Math.round((bookedMins / 60 / availableHours) * 100) : 0
    return { ...s, pct, apptCount: appts.length }
  })

  // Next appointment
  const next = appointments
    .filter(a => a.startTime >= now && a.status !== "cancelled")
    .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())[0]

  async function handleRescheduleAndReassign(apptId: string, newStart: Date, newStaffId: string) {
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
          staffId: newStaffId,
        })
      })
      if (res.ok) {
        router.refresh()
      } else {
        const data = await res.json()
        alert(data.error || "Failed to reassign")
      }
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Staff columns */}
      <div className="flex-1 overflow-x-auto scrollbar-premium">
        <div className="min-w-[600px] p-4 flex flex-col h-[calc(100vh-14rem)]">
          <div className="mb-3 shrink-0">
            <h2 className="text-lg font-semibold">Staff Resource View</h2>
            <p className="text-sm text-muted-foreground">{format(currentDate, "EEEE, MMMM d, yyyy")}</p>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-premium relative pr-2">
            {/* Staff headers */}
            <div className="flex gap-2 mb-2 sticky top-0 bg-background/95 backdrop-blur-md z-30 py-2 border-b">
              <div className="w-16 shrink-0" />
              {staff.map(s => (
                <div key={s.id} className="flex-1 min-w-[120px] text-center p-2 rounded-lg bg-muted/40 shadow-sm border border-border/40">
                  <div className="w-10 h-10 rounded-full mx-auto flex items-center justify-center text-white text-xs font-bold" style={{ background: s.color }}>
                    {s.name.split(" ").map(p => p[0]).slice(0, 2).join("")}
                  </div>
                  <div className="text-xs font-medium mt-1 truncate">{s.name}</div>
                </div>
              ))}
            </div>

            {/* Time grid + staff columns */}
            <div className="flex gap-2 relative mt-2">
            {/* Time labels */}
            <div className="w-16 shrink-0">
              {hours.map(h => (
                <div key={h} className="text-[10px] text-muted-foreground text-right pr-2 -translate-y-1.5" style={{ height: HOUR_HEIGHT }}>
                  {format(new Date().setHours(h, 0, 0, 0), "h:mm")}
                </div>
              ))}
            </div>

            {/* Staff columns */}
            {staff.map(s => {
              const dayAppts = apptsByStaff.get(s.id) ?? []
              return (
                <div key={s.id} className="flex-1 min-w-[120px] relative border-l">
                  {/* Hour cells / Drop targets */}
                  {hours.map(h => {
                    const dayOfWeek = currentDate.getDay()
                    const isNonWorkingHour = showAvailability && isStaffNonWorking(s.id, dayOfWeek, h, workingHours)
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
                          const newStart = new Date(currentDate)
                          newStart.setHours(h, 0, 0, 0)
                          handleRescheduleAndReassign(apptId, newStart, s.id)
                        }}
                      />
                    )
                  })}
                  {/* Current time indicator */}
                  {isToday(currentDate) && now.getHours() >= startHour && now.getHours() <= endHour && (
                    <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: ((now.getHours() - startHour) + now.getMinutes() / 60) * HOUR_HEIGHT }}>
                      <div className="h-0.5 bg-red-500" />
                    </div>
                  )}
                  {/* Appointments */}
                  {dayAppts.map(a => {
                    const top = ((a.startTime.getHours() - startHour) + a.startTime.getMinutes() / 60) * HOUR_HEIGHT
                    const height = Math.max(((a.endTime.getTime() - a.startTime.getTime()) / (60 * 1000) / 60) * HOUR_HEIGHT, 26)
                    const isShort = height < 36
                    const textColor = getTextColorForBg(a.service.color)

                    return (
                      <Link
                        key={a.id}
                        href={`/appointments/${a.id}`}
                        draggable={true}
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", a.id)
                          e.dataTransfer.effectAllowed = "move"
                        }}
                        className="absolute left-0.5 right-0.5 rounded-lg p-1 overflow-hidden hover:shadow-lg hover:z-30 transition-all"
                        style={{ top, height, background: a.service.color, color: textColor }}
                      >
                        {isShort ? (
                          <div className="flex items-center gap-1 text-[9px] leading-none truncate w-full h-full">
                            <span className="font-bold shrink-0">{format(a.startTime, "h:mm")}</span>
                            <span className="opacity-70 shrink-0">|</span>
                            <span className="font-semibold truncate shrink min-w-0">{a.customer.firstName}</span>
                            <div className="ml-auto shrink-0 flex items-center">
                              {a.status === "confirmed" && <Check className="w-2.5 h-2.5" />}
                              {a.status === "pending" && <Clock className="w-2.5 h-2.5" />}
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col h-full justify-between">
                            <div className="flex items-center justify-between">
                              <span className="font-bold">{format(a.startTime, "h:mm")}</span>
                              {a.status === "confirmed" && <Check className="w-2.5 h-2.5" />}
                              {a.status === "pending" && <Clock className="w-2.5 h-2.5" />}
                            </div>
                            <div className="font-semibold truncate mt-0.5">{a.customer.firstName}</div>
                          </div>
                        )}
                      </Link>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>

      {/* Right summary panel */}
      <div className="w-64 shrink-0 hidden xl:flex flex-col gap-3 p-3 border-l bg-card/30 overflow-y-auto scrollbar-premium">
        {/* Daily Summary donut */}
        <Card className="shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Daily Summary</CardTitle>
          </CardHeader>
          <CardContent className="pb-3">
            <div className="flex items-center gap-3">
              <SummaryDonut confirmed={confirmed} pending={pending} completed={completed} total={total} />
              <div className="flex-1 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-blue-500" />Confirmed</span>
                  <span className="font-semibold">{confirmed}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-500" />Pending</span>
                  <span className="font-semibold">{pending}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-indigo-500" />Completed</span>
                  <span className="font-semibold">{completed}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Capacity bars */}
        <Card className="shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Capacity</CardTitle>
          </CardHeader>
          <CardContent className="pb-3 space-y-2">
            {capacityByStaff.map(s => (
              <div key={s.id}>
                <div className="flex items-center justify-between text-xs mb-0.5">
                  <span className="truncate">{s.name}</span>
                  <span className={cn("font-semibold", s.pct > 100 ? "text-red-600" : s.pct > 80 ? "text-amber-600" : "text-muted-foreground")}>{s.pct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={cn("h-full rounded-full", s.pct > 100 ? "bg-red-500" : s.pct > 80 ? "bg-amber-500" : "bg-primary")}
                    style={{ width: `${Math.min(s.pct, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Next appointment */}
        {next && (
          <Card className="shadow-premium">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Next Appointment</CardTitle>
            </CardHeader>
            <CardContent className="pb-3">
              <Link href={`/appointments/${next.id}`} className="block p-3 rounded-lg bg-primary/5 hover:bg-primary/10 transition-colors">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-sm truncate">{next.customer.firstName} {next.customer.lastName}</div>
                    <div className="truncate text-xs text-muted-foreground">{next.service.name} - {format(next.startTime, "h:mm a")}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-primary" />
                </div>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

function SummaryDonut({ confirmed, pending, completed, total }: { confirmed: number; pending: number; completed: number; total: number }) {
  const size = 64
  const stroke = 8
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius

  const segments = [
    { value: confirmed, color: "#3B82F6" },
    { value: pending, color: "#F59E0B" },
    { value: completed, color: "#6366F1" },
  ].filter(s => s.value > 0)

  const computed = segments.reduce<{ dash: number; offset: number; color: string }[]>((acc, s) => {
    const dash = (s.value / total) * circumference
    const offset = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].dash : 0
    acc.push({ dash, offset, color: s.color })
    return acc
  }, [])

  return (
    <svg width={size} height={size} className="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--muted)" strokeWidth={stroke} />
      {computed.map((seg, i) => (
        <circle
          key={i}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={seg.color}
          strokeWidth={stroke}
          strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
          strokeDashoffset={-seg.offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      ))}
      <text x={size / 2} y={size / 2} textAnchor="middle" dominantBaseline="central" className="fill-foreground text-[11px] font-bold">
        {total}
      </text>
    </svg>
  )
}
