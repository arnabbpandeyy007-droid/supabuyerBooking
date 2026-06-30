"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Move } from "lucide-react"
import { MoveAppointmentDialog } from "./move-appointment-dialog"

type Staff = { id: string; name: string }

export function MoveAppointmentButton({
  appointmentId,
  currentStartTime,
  currentStaffId,
  staff,
  disabled,
}: {
  appointmentId: string
  currentStartTime: Date
  currentStaffId: string | null
  staff: Staff[]
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="w-full"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <Move className="w-3.5 h-3.5 mr-1" /> Move / Reschedule
      </Button>
      <MoveAppointmentDialog
        appointmentId={appointmentId}
        currentStartTime={currentStartTime}
        currentStaffId={currentStaffId}
        staff={staff}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  )
}
