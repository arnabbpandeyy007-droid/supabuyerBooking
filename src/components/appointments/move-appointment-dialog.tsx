"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Move } from "lucide-react"
import { format } from "date-fns"

type Staff = { id: string; name: string }

export function MoveAppointmentDialog({
  appointmentId,
  currentStartTime,
  currentStaffId,
  staff,
  open,
  onOpenChange,
}: {
  appointmentId: string
  currentStartTime: Date
  currentStaffId: string | null
  staff: Staff[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  // Keyed on appointmentId+open so state resets fresh each time the dialog opens
  // (see the key prop on the inner component below)
  return (
    <MoveAppointmentDialogInner
      key={`${appointmentId}-${open}`}
      appointmentId={appointmentId}
      currentStartTime={currentStartTime}
      currentStaffId={currentStaffId}
      staff={staff}
      open={open}
      onOpenChange={onOpenChange}
    />
  )
}

function MoveAppointmentDialogInner({
  appointmentId,
  currentStartTime,
  currentStaffId,
  staff,
  open,
  onOpenChange,
}: {
  appointmentId: string
  currentStartTime: Date
  currentStaffId: string | null
  staff: Staff[]
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const [date, setDate] = useState(format(currentStartTime, "yyyy-MM-dd"))
  const [time, setTime] = useState(format(currentStartTime, "HH:mm"))
  const [staffId, setStaffId] = useState(currentStaffId ?? "")
  const [notifyCustomer, setNotifyCustomer] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onMove() {
    setError(null)
    const start = new Date(`${date}T${time}:00`)
    if (isNaN(start.getTime())) {
      setError("Invalid date or time")
      return
    }
    if (!staffId) {
      setError("Please select a staff member")
      return
    }

    setLoading(true)
    const res = await fetch(`/api/appointments/${appointmentId}/reschedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        newStartTime: start.toISOString(),
        newStaffId: staffId,
        notifyCustomer,
      }),
    })
    setLoading(false)

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error ?? "Failed to reschedule")
      return
    }

    const data = await res.json()
    toast.success(`Moved to ${format(start, "EEE, MMM d · h:mm a")}`, {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: async () => {
          const undoRes = await fetch(`/api/appointments/${appointmentId}/reschedule`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              newStartTime: currentStartTime.toISOString(),
              newStaffId: currentStaffId ?? undefined,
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
    })
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Move className="w-4 h-4" /> Move appointment
          </DialogTitle>
          <DialogDescription>
            Reschedule to a new time, day, or staff member. Same conflict rules apply — the server re-validates before committing.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="move-date">Date</Label>
              <Input
                id="move-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="move-time">Time</Label>
              <Input
                id="move-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Staff member</Label>
            <Select value={staffId} onValueChange={setStaffId}>
              <SelectTrigger><SelectValue placeholder="Choose staff" /></SelectTrigger>
              <SelectContent>
                {staff.map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Switch checked={notifyCustomer} onCheckedChange={setNotifyCustomer} />
            Notify the customer of this change
          </label>

          {error && (
            <div className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onMove} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Move className="w-4 h-4 mr-2" />}
            Move appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
