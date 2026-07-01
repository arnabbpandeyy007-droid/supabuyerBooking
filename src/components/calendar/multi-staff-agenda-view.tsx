"use client"

import { useState, useMemo, useCallback } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  pointerWithin,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core"
import { format, addMinutes, startOfDay, isSameDay } from "date-fns"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Loader2, Move, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  service: { name: string; color: string; durationMin: number }
  staff: { id: string; name: string; color: string } | null
  customer: { firstName: string; lastName: string }
  isFirstTime: boolean
  customerNoShowCount: number
}

type Staff = { id: string; name: string; color: string }

type BusySlot = {
  staffId: string
  startTime: Date
  endTime: Date
  appointmentId: string
}

// Grid config
const START_HOUR = 8
const END_HOUR = 20
const SLOT_MINUTES = 30 // grid snap increment
const HOUR_HEIGHT = 60 // px per hour
const SLOT_HEIGHT = HOUR_HEIGHT * (SLOT_MINUTES / 60) // px per slot

function getSlotsForDay(day: Date) {
  const slots: { time: Date; hour: number; minute: number; y: number }[] = []
  const dayStart = startOfDay(day)
  for (let h = START_HOUR; h < END_HOUR; h++) {
    for (let m = 0; m < 60; m += SLOT_MINUTES) {
      const time = new Date(dayStart)
      time.setHours(h, m, 0, 0)
      slots.push({ time, hour: h, minute: m, y: (h - START_HOUR) * HOUR_HEIGHT + (m / 60) * HOUR_HEIGHT })
    }
  }
  return slots
}

function findNearestSlot(time: Date, day: Date) {
  // Snap to nearest SLOT_MINUTES increment
  const snapped = new Date(time)
  const min = snapped.getMinutes()
  const remainder = min % SLOT_MINUTES
  if (remainder >= SLOT_MINUTES / 2) {
    snapped.setMinutes(min + (SLOT_MINUTES - remainder), 0, 0)
  } else {
    snapped.setMinutes(min - remainder, 0, 0)
  }
  // Clamp to working hours
  const dayStart = startOfDay(day)
  const earliest = new Date(dayStart)
  earliest.setHours(START_HOUR, 0, 0, 0)
  const latest = new Date(dayStart)
  latest.setHours(END_HOUR, 0, 0, 0)
  if (snapped < earliest) return earliest
  if (snapped > latest) return latest
  return snapped
}

function isSlotBusy(slotStart: Date, slotEnd: Date, staffId: string, busySlots: BusySlot[], excludeApptId?: string) {
  return busySlots.some(
    (b) =>
      b.staffId === staffId &&
      b.appointmentId !== excludeApptId &&
      b.startTime < slotEnd &&
      b.endTime > slotStart,
  )
}

function DraggableAppt({ appt, staffColor }: { appt: Appt; staffColor: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: appt.id,
    data: { appt },
  })

  const top = (appt.startTime.getHours() - START_HOUR) * HOUR_HEIGHT + (appt.startTime.getMinutes() / 60) * HOUR_HEIGHT
  const height = (appt.endTime.getTime() - appt.startTime.getTime()) / (60 * 1000) * (HOUR_HEIGHT / 60)

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        "absolute left-1 right-1 rounded-md text-white text-[10px] p-1 cursor-grab active:cursor-grabbing transition-opacity border-l-2",
        isDragging && "opacity-30",
      )}
      style={{
        background: appt.service.color,
        top,
        height: Math.max(height, 20),
        borderLeftColor: staffColor,
      }}
      title={`${appt.service.name} · ${appt.customer.firstName} ${appt.customer.lastName} · ${format(appt.startTime, "h:mm a")}`}
    >
      <div className="font-medium truncate">{format(appt.startTime, "h:mm")} {appt.service.name}</div>
      <div className="truncate opacity-90">{appt.customer.firstName} {appt.customer.lastName}</div>
      {appt.isFirstTime && <span className="absolute top-0.5 right-1">✨</span>}
    </div>
  )
}

function DroppableSlot({ staffId, slotTime, day, isBusy, isValid }: {
  staffId: string
  slotTime: Date
  day: Date
  isBusy: boolean
  isValid: boolean
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: `${staffId}-${slotTime.toISOString()}`,
    data: { staffId, slotTime, day },
  })

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "absolute left-0 right-0 transition-colors",
        isOver && isValid && "bg-emerald-500/20 ring-2 ring-emerald-500 ring-inset",
        isOver && !isValid && "bg-red-500/20 ring-2 ring-red-500 ring-inset",
        isBusy && "bg-muted/20",
      )}
      style={{
        top: (slotTime.getHours() - START_HOUR) * HOUR_HEIGHT + (slotTime.getMinutes() / 60) * HOUR_HEIGHT,
        height: SLOT_HEIGHT,
      }}
    />
  )
}

export function MultiStaffAgendaView({
  appointments,
  staff,
  day,
}: {
  appointments: Appt[]
  staff: Staff[]
  day: Date
}) {
  const router = useRouter()
  const [activeAppt, setActiveAppt] = useState<Appt | null>(null)
  const [pendingMove, setPendingMove] = useState<{
    appt: Appt
    newStaffId: string
    newStartTime: Date
    newEndTime: Date
  } | null>(null)
  const [notifyCustomer, setNotifyCustomer] = useState(false)
  const [committing, setCommitting] = useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  )

  // Build busy slots map for conflict detection
  const busySlots: BusySlot[] = useMemo(() => {
    return appointments
      .filter((a) => a.staffId && a.status !== "cancelled")
      .map((a) => ({
        staffId: a.staff!.id,
        startTime: a.startTime,
        endTime: a.endTime,
        appointmentId: a.id,
      }))
  }, [appointments])

  // Group appointments by staff
  const apptsByStaff = useMemo(() => {
    const map = new Map<string, Appt[]>()
    for (const a of appointments) {
      const key = a.staff?.id ?? "unassigned"
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(a)
    }
    return map
  }, [appointments])

  const daySlots = useMemo(() => getSlotsForDay(day), [day])

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const appt = event.active.data.current?.appt as Appt | undefined
    if (appt) setActiveAppt(appt)
  }, [])

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveAppt(null)
    const { active, over } = event
    if (!over) return

    const appt = active.data.current?.appt as Appt
    const dropData = over.data.current as { staffId: string; slotTime: Date; day: Date } | undefined
    if (!dropData || !appt.staff) return

    const newStaffId = dropData.staffId
    const newStartTime = findNearestSlot(dropData.slotTime, dropData.day)
    const newEndTime = new Date(newStartTime.getTime() + appt.service.durationMin * 60_000)

    // Skip if no actual change
    if (
      newStaffId === appt.staff.id &&
      newStartTime.getTime() === appt.startTime.getTime()
    ) {
      return
    }

    // Client-side conflict check (server re-validates)
    const conflict = isSlotBusy(newStartTime, newEndTime, newStaffId, busySlots, appt.id)
    if (conflict) {
      toast.error("Cannot move — that slot is already occupied")
      return
    }

    // Open confirmation popover (as a dialog)
    setPendingMove({ appt, newStaffId, newStartTime, newEndTime })
    setNotifyCustomer(false)
  }, [busySlots])

  async function commitMove() {
    if (!pendingMove) return
    const { appt, newStaffId, newStartTime } = pendingMove
    setCommitting(true)

    const originalStartTime = appt.startTime
    const originalStaffId = appt.staff?.id ?? null

    // Optimistic update: close dialog immediately
    setPendingMove(null)
    setCommitting(false)

    const res = await fetch(`/api/appointments/${appt.id}/reschedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newStartTime: newStartTime.toISOString(),
        newStaffId,
        notifyCustomer,
      }),
    })

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      // Rollback: show error, refresh to restore server state
      toast.error(data.error ?? "Move rejected — reverting")
      router.refresh()
      return
    }

    // Success — show undo toast
    const newStaffName = staff.find((s) => s.id === newStaffId)?.name ?? "Unknown"
    const movedSameStaff = newStaffId === originalStaffId
    toast.success(
      `Moved to ${format(newStartTime, "EEE, h:mm a")}${movedSameStaff ? "" : ` · ${newStaffName}`}`,
      {
        duration: 7000,
        action: {
          label: "Undo",
          onClick: async () => {
            const undoRes = await fetch(`/api/appointments/${appt.id}/reschedule`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                newStartTime: originalStartTime.toISOString(),
                newStaffId: originalStaffId ?? undefined,
                notifyCustomer: false,
              }),
            })
            if (undoRes.ok) {
              toast.success("Move undone")
              router.refresh()
            } else {
              toast.error("Could not undo — move was committed")
            }
          },
        },
      },
    )
    router.refresh()
  }

  if (staff.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          No active staff members. Add staff to use the agenda view.
        </CardContent>
      </Card>
    )
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveAppt(null)}
    >
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          {/* Header row with staff names */}
          <div className="flex border-b sticky top-0 bg-background z-10">
            <div className="w-16 shrink-0 p-2 text-xs text-muted-foreground font-medium">
              {format(day, "EEE MMM d")}
            </div>
            {staff.map((s) => (
              <div key={s.id} className="flex-1 min-w-[120px] p-2 text-center border-l">
                <div className="flex items-center justify-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                  <span className="text-xs font-medium truncate">{s.name}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Time grid + appointment blocks */}
          <div className="flex relative" style={{ height: (END_HOUR - START_HOUR) * HOUR_HEIGHT }}>
            {/* Time labels column */}
            <div className="w-16 shrink-0 relative">
              {daySlots
                .filter((slot) => slot.minute === 0)
                .map((slot) => (
                  <div
                    key={slot.time.toISOString()}
                    className="absolute left-0 right-0 text-[10px] text-muted-foreground pr-2 text-right -translate-y-1/2"
                    style={{ top: slot.y }}
                  >
                    {format(slot.time, "h a")}
                  </div>
                ))}
              {/* Horizontal grid lines */}
              {daySlots
                .filter((slot) => slot.minute === 0)
                .map((slot) => (
                  <div
                    key={`line-${slot.time.toISOString()}`}
                    className="absolute left-0 right-0 border-t border-border/40"
                    style={{ top: slot.y }}
                  />
                ))}
            </div>

            {/* Staff columns */}
            {staff.map((s) => (
              <div key={s.id} className="flex-1 min-w-[120px] relative border-l border-border/40">
                {/* Drop targets */}
                {daySlots.map((slot) => {
                  const slotEnd = addMinutes(slot.time, SLOT_MINUTES)
                  const isBusy = isSlotBusy(slot.time, slotEnd, s.id, busySlots)
                  // A slot is a valid drop target if it's not busy and within working hours
                  const isValid = !isBusy
                  return (
                    <DroppableSlot
                      key={`${s.id}-${slot.time.toISOString()}`}
                      staffId={s.id}
                      slotTime={slot.time}
                      day={day}
                      isBusy={isBusy}
                      isValid={isValid}
                    />
                  )
                })}
                {/* Appointments for this staff */}
                {(apptsByStaff.get(s.id) ?? []).map((appt) => (
                  <DraggableAppt key={appt.id} appt={appt} staffColor={s.color} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Drag overlay — follows the cursor during drag */}
      <DragOverlay>
        {activeAppt ? (
          <div
            className="rounded-md text-white text-[10px] p-1 shadow-lg opacity-90 border-l-2"
            style={{
              background: activeAppt.service.color,
              borderLeftColor: activeAppt.staff?.color ?? "#666",
              width: 120,
              height: Math.max(
                ((activeAppt.endTime.getTime() - activeAppt.startTime.getTime()) / (60 * 1000)) * (HOUR_HEIGHT / 60),
                20,
              ),
            }}
          >
            <div className="font-medium">{activeAppt.service.name}</div>
            <div>{activeAppt.customer.firstName} {activeAppt.customer.lastName}</div>
          </div>
        ) : null}
      </DragOverlay>

      {/* Confirmation dialog on drop */}
      <Dialog open={!!pendingMove} onOpenChange={(open) => !open && !committing && setPendingMove(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Move className="w-4 h-4" /> Confirm move
            </DialogTitle>
            <DialogDescription>
              {pendingMove && (
                <>
                  Move <strong>{pendingMove.appt.service.name}</strong> for{" "}
                  <strong>{pendingMove.appt.customer.firstName} {pendingMove.appt.customer.lastName}</strong>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {pendingMove && (
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-md bg-muted/40 p-2">
                  <div className="text-xs text-muted-foreground">From</div>
                  <div className="font-medium">{format(pendingMove.appt.startTime, "EEE, h:mm a")}</div>
                  <div className="text-xs text-muted-foreground">{pendingMove.appt.staff?.name}</div>
                </div>
                <div className="rounded-md bg-emerald-500/5 border border-emerald-500/20 p-2">
                  <div className="text-xs text-muted-foreground">To</div>
                  <div className="font-medium">{format(pendingMove.newStartTime, "EEE, h:mm a")}</div>
                  <div className="text-xs text-muted-foreground">
                    {staff.find((s) => s.id === pendingMove.newStaffId)?.name}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <Switch checked={notifyCustomer} onCheckedChange={setNotifyCustomer} />
                <Label>Notify the customer of this change</Label>
              </label>

              <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/30 rounded-md p-2">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>Conflict rules are re-checked on the server before committing. If another booking was made in the meantime, the move will be rejected.</span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingMove(null)}>Cancel</Button>
            <Button onClick={commitMove} disabled={committing}>
              {committing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Move className="w-4 h-4 mr-2" />}
              Confirm move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DndContext>
  )
}
