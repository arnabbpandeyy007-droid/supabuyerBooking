"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, UserCog } from "lucide-react"

type Staff = { id: string; name: string }

export function ReassignStaff({
  appointmentId,
  currentStaffId,
  staff,
  serviceName,
}: {
  appointmentId: string
  currentStaffId: string | null
  staff: Staff[]
  serviceName: string
}) {
  const router = useRouter()
  const [selected, setSelected] = useState<string>("")
  const [loading, setLoading] = useState(false)

  // Filter out the current staff
  const eligible = staff.filter((s) => s.id !== currentStaffId)

  async function onReassign() {
    if (!selected) {
      toast.error("Pick a staff member first")
      return
    }
    setLoading(true)
    const res = await fetch(`/api/appointments/${appointmentId}/reassign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newStaffId: selected }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      toast.error(data.error ?? "Failed to reassign")
      return
    }
    const data = await res.json()
    toast.success(`Reassigned to ${data.newStaffName}`)
    setSelected("")
    router.refresh()
  }

  if (eligible.length === 0) {
    return (
      <div className="text-xs text-muted-foreground">
        No other staff members are trained for {serviceName}.
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="text-xs text-muted-foreground">
        Move this appointment to a different staff member without cancelling. Availability and service training are checked automatically.
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reassign" className="text-xs">Reassign to</Label>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger id="reassign"><SelectValue placeholder="Choose staff member" /></SelectTrigger>
          <SelectContent>
            {eligible.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <Button size="sm" className="w-full" disabled={!selected || loading} onClick={onReassign}>
        {loading ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <UserCog className="w-3.5 h-3.5 mr-1" />}
        Reassign
      </Button>
    </div>
  )
}
