"use client"

import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Check, X, AlertTriangle, Trash2, Undo2 } from "lucide-react"

// Snapshot of all data needed to recreate the appointment if undone
type ApptSnapshot = {
  serviceId: string
  staffId: string
  customerId: string
  startTime: string
  status: string
  source: string
  notes: string | null
  internalNotes: string | null
  discount: number
  tax: number
  paymentStatus: string
}

export function AppointmentActions({
  appointmentId,
  status,
  snapshot,
}: {
  appointmentId: string
  status: string
  snapshot?: ApptSnapshot
}) {
  const router = useRouter()
  const [loading, setLoading] = useState<string | null>(null)

  async function update(newStatus: string) {
    setLoading(newStatus)
    const res = await fetch(`/api/appointments/${appointmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    })
    setLoading(null)
    if (res.ok) {
      toast.success(`Marked as ${newStatus.replace("_", " ")}`)
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  async function cancel() {
    setLoading("cancel")
    const res = await fetch(`/api/appointments/${appointmentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "cancelled", cancellationReason: "Cancelled by staff" }),
    })
    setLoading(null)
    if (res.ok) {
      toast.success("Appointment cancelled", {
        duration: 7000,
        action: {
          label: "Undo",
          onClick: async () => {
            const undoRes = await fetch(`/api/appointments/${appointmentId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: "confirmed" }),
            })
            if (undoRes.ok) {
              toast.success("Cancellation undone")
              router.refresh()
            }
          },
        },
      })
      router.refresh()
    } else {
      toast.error("Failed to cancel")
    }
  }

  async function del() {
    setLoading("delete")
    const res = await fetch(`/api/appointments/${appointmentId}`, { method: "DELETE" })
    setLoading(null)
    if (res.ok) {
      // Navigate away immediately
      router.push("/appointments")
      router.refresh()

      // Show undo toast with 8-second window
      if (snapshot) {
        toast.success("Appointment deleted", {
          duration: 8000,
          action: {
            label: "Undo",
            onClick: async () => {
              try {
                const recreateRes = await fetch("/api/appointments", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    serviceId: snapshot.serviceId,
                    staffId: snapshot.staffId,
                    customerId: snapshot.customerId,
                    startTime: snapshot.startTime,
                    status: snapshot.status,
                    source: snapshot.source,
                    notes: snapshot.notes || undefined,
                    internalNotes: snapshot.internalNotes || undefined,
                    discount: snapshot.discount,
                    tax: snapshot.tax,
                    paymentStatus: snapshot.paymentStatus,
                  }),
                })
                if (recreateRes.ok) {
                  const data = await recreateRes.json()
                  toast.success("Appointment restored")
                  router.push(`/appointments/${data.id}`)
                  router.refresh()
                } else {
                  toast.error("Could not restore — data may be stale")
                }
              } catch {
                toast.error("Could not restore — data may be stale")
              }
            },
          },
        })
      } else {
        toast.success("Appointment deleted")
      }
    } else {
      toast.error("Failed to delete")
    }
  }

  return (
    <div className="space-y-2">
      {status === "pending" && (
        <Button className="w-full" variant="outline" disabled={loading === "confirmed"} onClick={() => update("confirmed")}>
          <Check className="w-4 h-4 mr-2" /> Confirm
        </Button>
      )}
      {status === "confirmed" && (
        <Button className="w-full" disabled={loading === "completed"} onClick={() => update("completed")}>
          <Check className="w-4 h-4 mr-2" /> Mark as completed
        </Button>
      )}
      {(status === "confirmed" || status === "pending") && (
        <Button className="w-full" variant="outline" disabled={loading === "no_show"} onClick={() => update("no_show")}>
          <AlertTriangle className="w-4 h-4 mr-2" /> Mark as no-show
        </Button>
      )}
      {(status === "confirmed" || status === "pending") && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" className="w-full text-amber-600">
              <X className="w-4 h-4 mr-2" /> Cancel appointment
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this appointment?</AlertDialogTitle>
              <AlertDialogDescription>
                The customer will be notified. This action is logged in the audit trail. You can undo within 7 seconds.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep appointment</AlertDialogCancel>
              <AlertDialogAction onClick={cancel}>Yes, cancel</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" className="w-full text-destructive">
            <Trash2 className="w-4 h-4 mr-2" /> Delete permanently
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this appointment?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the record. You can undo within 8 seconds to restore it with all data intact.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction onClick={del} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
