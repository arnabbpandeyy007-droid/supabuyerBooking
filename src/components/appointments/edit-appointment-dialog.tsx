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
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { SearchableCombobox } from "@/components/ui-utils/searchable-combobox"
import { Loader2, Pencil } from "lucide-react"
import { format } from "date-fns"

type Service = { id: string; name: string; durationMin: number; price: number }
type Staff = { id: string; name: string }
type Customer = { id: string; firstName: string; lastName: string; email: string }

export function EditAppointmentDialog({
  appointmentId,
  open,
  onOpenChange,
  current,
  services,
  staff,
  customers,
}: {
  appointmentId: string
  open: boolean
  onOpenChange: (open: boolean) => void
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
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [serviceId, setServiceId] = useState(current.serviceId)
  const [staffId, setStaffId] = useState(current.staffId)
  const [customerId, setCustomerId] = useState(current.customerId)
  const [date, setDate] = useState(format(current.startTime, "yyyy-MM-dd"))
  const [time, setTime] = useState(format(current.startTime, "HH:mm"))
  const [notes, setNotes] = useState(current.notes ?? "")
  const [internalNotes, setInternalNotes] = useState(current.internalNotes ?? "")
  const [discount, setDiscount] = useState(String(current.discount))
  const [tax, setTax] = useState(String(current.tax))
  const [paymentStatus, setPaymentStatus] = useState(current.paymentStatus)
  const [status, setStatus] = useState(current.status)

  async function onSave() {
    setError(null)
    setLoading(true)
    const start = new Date(`${date}T${time}:00`)
    if (isNaN(start.getTime())) {
      setError("Invalid date or time")
      setLoading(false)
      return
    }

    const res = await fetch(`/api/appointments/${appointmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId,
        staffId: staffId || null,
        customerId,
        startTime: start.toISOString(),
        notes: notes || null,
        internalNotes: internalNotes || null,
        discount: parseFloat(discount) || 0,
        tax: parseFloat(tax) || 0,
        paymentStatus,
        status,
      }),
    })
    setLoading(false)

    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error ?? "Failed to save")
      return
    }

    toast.success("Appointment updated", {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: async () => {
          const undoRes = await fetch(`/api/appointments/${appointmentId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              serviceId: current.serviceId,
              staffId: current.staffId || null,
              customerId: current.customerId,
              startTime: current.startTime.toISOString(),
              notes: current.notes,
              internalNotes: current.internalNotes,
              discount: current.discount,
              tax: current.tax,
              paymentStatus: current.paymentStatus,
              status: current.status,
            }),
          })
          if (undoRes.ok) {
            toast.success("Edit undone")
            router.refresh()
          }
        },
      },
    })
    onOpenChange(false)
    router.refresh()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="w-4 h-4" /> Edit appointment
          </DialogTitle>
          <DialogDescription>Update any field. All changes are audit-logged.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Service */}
          <div className="space-y-1.5">
            <Label className="text-xs">Service</Label>
            <SearchableCombobox
              options={services.map((s) => ({
                value: s.id,
                label: s.name,
                meta: `${s.durationMin}m · $${s.price}`,
              }))}
              value={serviceId}
              onChange={setServiceId}
              placeholder="Select service..."
              searchPlaceholder="Search services..."
              emptyText="No services found."
            />
          </div>

          {/* Staff */}
          <div className="space-y-1.5">
            <Label className="text-xs">Staff</Label>
            <SearchableCombobox
              options={staff.map((s) => ({ value: s.id, label: s.name }))}
              value={staffId}
              onChange={setStaffId}
              placeholder="Select staff..."
              searchPlaceholder="Search staff..."
              emptyText="No staff found."
            />
          </div>

          {/* Customer */}
          <div className="space-y-1.5">
            <Label className="text-xs">Customer</Label>
            <SearchableCombobox
              options={customers.map((c) => ({
                value: c.id,
                label: `${c.firstName} ${c.lastName}`,
                description: c.email,
              }))}
              value={customerId}
              onChange={setCustomerId}
              placeholder="Select customer..."
              searchPlaceholder="Search customers..."
              emptyText="No customers found."
            />
          </div>

          {/* Date + Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Date</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Time</Label>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>

          {/* Status + Payment */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Status</Label>
              <SearchableCombobox
                options={[
                  { value: "confirmed", label: "Confirmed" },
                  { value: "pending", label: "Pending" },
                  { value: "completed", label: "Completed" },
                  { value: "cancelled", label: "Cancelled" },
                  { value: "no_show", label: "No Show" },
                ]}
                value={status}
                onChange={(v) => setStatus(v)}
                placeholder="Select..."
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Payment</Label>
              <SearchableCombobox
                options={[
                  { value: "paid", label: "Paid" },
                  { value: "partial", label: "Partial" },
                  { value: "pay_later", label: "Pay Later" },
                ]}
                value={paymentStatus}
                onChange={setPaymentStatus}
                placeholder="Select..."
              />
            </div>
          </div>

          {/* Discount + Tax */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Discount ($)</Label>
              <Input type="number" min={0} step={0.01} value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Tax ($)</Label>
              <Input type="number" min={0} step={0.01} value={tax} onChange={(e) => setTax(e.target.value)} />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-xs">Notes (customer-facing)</Label>
            <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Internal notes (staff only)</Label>
            <Textarea rows={2} value={internalNotes} onChange={(e) => setInternalNotes(e.target.value)} />
          </div>

          {error && (
            <div className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSave} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Pencil className="w-4 h-4 mr-2" />}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
