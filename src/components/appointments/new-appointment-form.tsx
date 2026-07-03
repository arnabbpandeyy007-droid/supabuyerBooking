"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { z } from "zod"
import { format } from "date-fns"
import { useQuery, useMutation } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"

const schema = z.object({
  serviceId: z.string().min(1, "Pick a service"),
  staffId: z.string().min(1, "Pick a staff member"),
  customerId: z.string().min(1, "Pick a customer"),
  date: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid date"),
  time: z.string().min(1, "Pick a time"),
  status: z.enum(["confirmed", "pending", "completed", "walk_in"]),
  notes: z.string().optional(),
})

type Service = { id: string; name: string; durationMin: number }
type Staff = { id: string; name: string; services: { serviceId: string }[] }
type Customer = { id: string; firstName: string; lastName: string; email: string }

export function NewAppointmentForm({
  organizationId,
  services,
  staff,
  customers,
  onSuccess,
}: {
  organizationId: string
  services: Service[]
  staff: Staff[]
  customers: Customer[]
  onSuccess?: () => void
}) {
  const router = useRouter()
  const [form, setForm] = useState({
    serviceId: "",
    staffId: "",
    customerId: "",
    date: format(new Date(), "yyyy-MM-dd"),
    time: "",
    status: "confirmed" as "confirmed" | "pending" | "completed" | "walk_in",
    notes: "",
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const availableStaff = staff.filter((s) => !form.serviceId || s.services.some((x) => x.serviceId === form.serviceId))

  // Fetch slots
  const slotsQuery = useQuery({
    queryKey: ["staff-slots", organizationId, form.serviceId, form.staffId, form.date],
    enabled: !!form.serviceId && !!form.staffId,
    queryFn: async () => {
      const res = await fetch("/api/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId,
          serviceId: form.serviceId,
          staffId: form.staffId,
          date: new Date(form.date).toISOString(),
        }),
      })
      if (!res.ok) return []
      const data = await res.json()
      return data.slots as { startTime: string; endTime: string }[]
    },
  })

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitError(null)
    const parsed = schema.safeParse(form)
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const issue of parsed.error.issues) errs[issue.path[0] as string] = issue.message
      setErrors(errs)
      return
    }
    setErrors({})
    setLoading(true)
    const start = new Date(`${form.date}T${form.time}:00`)
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: form.serviceId,
        staffId: form.staffId,
        customerId: form.customerId,
        startTime: start.toISOString(),
        status: form.status === "walk_in" ? "confirmed" : form.status,
        source: form.status === "walk_in" ? "walk_in" : "staff_created",
        notes: form.notes,
      }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      const msg = data.error ?? "Failed to create appointment"
      setSubmitError(msg)
      toast.error(msg)
      return
    }
    const data = await res.json()
    toast.success("Appointment created")
    if (onSuccess) {
      onSuccess()
    } else {
      router.push(`/appointments/${data.id}`)
    }
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label>Service *</Label>
          <Select value={form.serviceId} onValueChange={(v) => setForm({ ...form, serviceId: v, staffId: "", time: "" })}>
            <SelectTrigger><SelectValue placeholder="Choose service" /></SelectTrigger>
            <SelectContent>
              {services.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} · {s.durationMin}m</SelectItem>)}
            </SelectContent>
          </Select>
          {errors.serviceId && <p className="text-xs text-destructive">{errors.serviceId}</p>}
        </div>
        <div className="space-y-1.5">
          <Label>Staff *</Label>
          <Select value={form.staffId} onValueChange={(v) => setForm({ ...form, staffId: v, time: "" })} disabled={!form.serviceId}>
            <SelectTrigger><SelectValue placeholder={form.serviceId ? "Choose staff" : "Pick service first"} /></SelectTrigger>
            <SelectContent>
              {availableStaff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {errors.staffId && <p className="text-xs text-destructive">{errors.staffId}</p>}
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label>Customer *</Label>
          <Select value={form.customerId} onValueChange={(v) => setForm({ ...form, customerId: v })}>
            <SelectTrigger><SelectValue placeholder="Choose customer" /></SelectTrigger>
            <SelectContent>
              {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.firstName} {c.lastName} · {c.email}</SelectItem>)}
            </SelectContent>
          </Select>
          {errors.customerId && <p className="text-xs text-destructive">{errors.customerId}</p>}
          {customers.length === 0 && <p className="text-xs text-muted-foreground">No customers yet — add one first.</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="date">Date *</Label>
          <Input id="date" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, time: "" })} />
        </div>
        <div className="space-y-1.5">
          <Label>Time *</Label>
          <Select value={form.time} onValueChange={(v) => setForm({ ...form, time: v })} disabled={!form.staffId}>
            <SelectTrigger><SelectValue placeholder={form.staffId ? "Pick a time" : "Pick staff first"} /></SelectTrigger>
            <SelectContent>
              {slotsQuery.data?.map((s) => {
                const d = new Date(s.startTime)
                return <SelectItem key={s.startTime} value={format(d, "HH:mm")}>{format(d, "h:mm a")}</SelectItem>
              }) ?? []}
            </SelectContent>
          </Select>
          {slotsQuery.isLoading && <p className="text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Loading slots…</p>}
          {slotsQuery.data?.length === 0 && form.staffId && <p className="text-xs text-muted-foreground">No available slots. Try another date or staff.</p>}
          {errors.time && <p className="text-xs text-destructive">{errors.time}</p>}
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label>Status</Label>
          <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as any })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="walk_in">Walk-in</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </div>
      </div>

      {submitError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
          {submitError}
        </div>
      )}

      <div className="flex gap-2 pt-2">
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
          Create appointment
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/appointments")}>Cancel</Button>
      </div>
    </form>
  )
}
