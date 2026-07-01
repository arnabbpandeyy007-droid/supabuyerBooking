"use client"

import Link from "next/link"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui-utils/states"
import { Search, Calendar, Filter } from "lucide-react"
import { format, isToday, isTomorrow, isPast } from "date-fns"
import { toast } from "sonner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  source: string
  price: number
  notes: string | null
  service: { id: string; name: string; color: string; durationMin: number }
  staff: { id: string; name: string } | null
  customer: { id: string; firstName: string; lastName: string; email: string }
}

const STATUS_TONES: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  completed: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  cancelled: "bg-muted text-muted-foreground",
  no_show: "bg-red-500/10 text-red-700 dark:text-red-400",
}

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount) } catch { return `$${amount.toFixed(2)}` }
}

function formatDayLabel(d: Date) {
  if (isToday(d)) return "Today"
  if (isTomorrow(d)) return "Tomorrow"
  if (isPast(d)) return format(d, "MMM d, yyyy")
  return format(d, "EEE, MMM d")
}

export function AppointmentsTable({
  appointments,
  currentStatus,
  currency,
}: {
  appointments: Appt[]
  currentStatus?: string
  currency: string
}) {
  const router = useRouter()
  const [search, setSearch] = useState("")

  const filtered = appointments.filter((a) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      a.service.name.toLowerCase().includes(q) ||
      a.customer.firstName.toLowerCase().includes(q) ||
      a.customer.lastName.toLowerCase().includes(q) ||
      a.customer.email.toLowerCase().includes(q) ||
      (a.staff?.name ?? "").toLowerCase().includes(q)
    )
  })

  async function updateStatus(id: string, status: string) {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      toast.success(`Marked as ${status.replace("_", " ")}`)
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  if (appointments.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No appointments"
            description="Appointments will appear here once customers start booking or you create them manually."
            icon={<Calendar className="w-5 h-5" />}
            action={<Button asChild><Link href="/appointments/new">New appointment</Link></Button>}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search by service, customer, staff…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={currentStatus ?? "all"} onValueChange={(v) => router.push(v === "all" ? "/appointments" : `/appointments?status=${v}`)}>
          <SelectTrigger className="w-full sm:w-44">
            <Filter className="w-3 h-3 mr-1" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="confirmed">Confirmed</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="cancelled">Cancelled</SelectItem>
            <SelectItem value="no_show">No-show</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="divide-y">
            {filtered.map((a) => (
              <div key={a.id} className="flex items-start gap-3 p-4">
                <div className="w-1.5 self-stretch rounded-full" style={{ background: a.service.color }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link href={`/appointments/${a.id}`} className="font-medium hover:underline">{a.service.name}</Link>
                    <Badge variant="secondary" className={`text-[10px] capitalize ${STATUS_TONES[a.status] ?? ""}`}>{a.status.replace("_", " ")}</Badge>
                    <Badge variant="outline" className="text-[10px] capitalize">{a.source.replace("_", " ")}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {a.customer.firstName} {a.customer.lastName}{a.staff ? ` · ${a.staff.name}` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDayLabel(a.startTime)} · {format(a.startTime, "h:mm a")} – {format(a.endTime, "h:mm a")} · {formatCurrency(a.price, currency)}
                  </p>
                </div>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {a.status === "confirmed" && (
                    <Button size="sm" variant="outline" onClick={() => updateStatus(a.id, "completed")}>Complete</Button>
                  )}
                  {a.status === "pending" && (
                    <Button size="sm" variant="outline" onClick={() => updateStatus(a.id, "confirmed")}>Confirm</Button>
                  )}
                  {(a.status === "confirmed" || a.status === "pending") && (
                    <>
                      <Button size="sm" variant="ghost" className="text-amber-600" onClick={() => updateStatus(a.id, "no_show")}>No-show</Button>
                      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => updateStatus(a.id, "cancelled")}>Cancel</Button>
                    </>
                  )}
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No appointments match your search.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
