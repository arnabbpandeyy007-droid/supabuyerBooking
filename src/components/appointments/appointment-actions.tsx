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
import { Check, X, AlertTriangle, Trash2 } from "lucide-react"

export function AppointmentActions({ appointmentId, status }: { appointmentId: string; status: string }) {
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
      toast.success("Appointment cancelled")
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
      toast.success("Appointment deleted")
      router.push("/appointments")
      router.refresh()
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
                The customer will be notified. This action is logged in the audit trail.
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
              This permanently removes the record. Consider cancelling instead to keep history.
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
