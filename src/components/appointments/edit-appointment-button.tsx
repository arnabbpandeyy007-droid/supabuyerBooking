"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Pencil } from "lucide-react"
import { EditAppointmentDialog } from "./edit-appointment-dialog"

type Service = { id: string; name: string; durationMin: number; price: number }
type Staff = { id: string; name: string }
type Customer = { id: string; firstName: string; lastName: string; email: string }

export function EditAppointmentButton({
  appointmentId,
  current,
  services,
  staff,
  customers,
}: {
  appointmentId: string
  current: {
    serviceId: string
    staffId: string
    customerId: string
    startTime: Date
    notes: string | null
    internalNotes: string | null
    discount: number
    tax: number
    paymentStatus: string
    status: string
  }
  services: Service[]
  staff: Staff[]
  customers: Customer[]
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="sm" className="w-full" onClick={() => setOpen(true)}>
        <Pencil className="w-3.5 h-3.5 mr-1" /> Edit details
      </Button>
      <EditAppointmentDialog
        appointmentId={appointmentId}
        open={open}
        onOpenChange={setOpen}
        current={current}
        services={services}
        staff={staff}
        customers={customers}
      />
    </>
  )
}
