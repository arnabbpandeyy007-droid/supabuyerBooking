"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui-utils/states"
import { Trash2, Plus, CalendarOff, Loader2 } from "lucide-react"
import { format, isToday, isPast } from "date-fns"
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

type Blackout = {
  id: string
  title: string
  description: string | null
  startDate: Date
  endDate: Date
  isRecurring: boolean
  locationId: string | null
}

function formatDateRange(start: Date, end: Date) {
  if (format(start, "yyyy-MM-dd") === format(end, "yyyy-MM-dd")) {
    return format(start, "EEE, MMM d, yyyy")
  }
  return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`
}

export function BlackoutManager({
  blackouts,
  locations,
}: {
  blackouts: Blackout[]
  locations: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    title: "",
    description: "",
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: format(new Date(), "yyyy-MM-dd"),
    locationId: "",
    isRecurring: false,
  })
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const res = await fetch("/api/blackout-dates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, locationId: form.locationId || undefined }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json()
      toast.error(data.error ?? "Failed to create blackout")
      return
    }
    toast.success("Blackout date added")
    setForm({ title: "", description: "", startDate: format(new Date(), "yyyy-MM-dd"), endDate: format(new Date(), "yyyy-MM-dd"), locationId: "", isRecurring: false })
    setShowForm(false)
    router.refresh()
  }

  async function deleteBlackout(id: string) {
    const res = await fetch(`/api/blackout-dates/${id}`, { method: "DELETE" })
    if (res.ok) {
      toast.success("Blackout removed")
      router.refresh()
    } else {
      toast.error("Failed to delete")
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setShowForm(!showForm)}>
          {showForm ? <><Plus className="w-4 h-4 mr-1 rotate-45" />Cancel</> : <><Plus className="w-4 h-4 mr-1" />Add blackout</>}
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New blackout date</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="title">Title *</Label>
                <Input id="title" required placeholder="e.g. Independence Day, Annual Training" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="startDate">Start date *</Label>
                  <Input id="startDate" type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="endDate">End date *</Label>
                  <Input id="endDate" type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="location">Location (optional — leave blank for all locations)</Label>
                <Select value={form.locationId} onValueChange={(v) => setForm({ ...form, locationId: v })}>
                  <SelectTrigger><SelectValue placeholder="All locations" /></SelectTrigger>
                  <SelectContent>
                    {locations.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="description">Description (optional)</Label>
                <Textarea id="description" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.isRecurring} onCheckedChange={(v) => setForm({ ...form, isRecurring: v })} />
                Recurs annually (same dates each year)
              </label>
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CalendarOff className="w-4 h-4 mr-2" />}
                Create blackout
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          {blackouts.length === 0 ? (
            <EmptyState
              title="No blackout dates"
              description="Add holidays, training days, or emergency closures here. Bookings will be blocked during these periods."
              icon={<CalendarOff className="w-5 h-5" />}
            />
          ) : (
            <div className="divide-y">
              {blackouts.map((b) => {
                const active = isToday(b.startDate) || isToday(b.endDate) || (b.startDate <= new Date() && b.endDate >= new Date())
                const past = isPast(b.endDate) && !active
                return (
                  <div key={b.id} className="flex items-start gap-3 p-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-medium">{b.title}</p>
                        {active && <Badge className="text-[10px] bg-red-500/10 text-red-700 dark:text-red-400">Active now</Badge>}
                        {past && <Badge variant="secondary" className="text-[10px]">Past</Badge>}
                        {b.isRecurring && <Badge variant="outline" className="text-[10px]">Annual</Badge>}
                        {b.locationId && <Badge variant="outline" className="text-[10px]">{locations.find((l) => l.id === b.locationId)?.name ?? "Location"}</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{formatDateRange(b.startDate, b.endDate)}</p>
                      {b.description && <p className="text-xs text-muted-foreground mt-1">{b.description}</p>}
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete "{b.title}"?</AlertDialogTitle>
                          <AlertDialogDescription>This will remove the blackout and allow bookings during this period again.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteBlackout(b.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
