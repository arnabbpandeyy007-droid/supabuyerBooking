"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Plus, MapPin, Trash2, Pencil, Loader2, X, Check } from "lucide-react"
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

type Location = {
  id: string
  name: string
  address: string | null
  city: string | null
  phone: string | null
  timezone: string
  isActive: boolean
}

export function LocationsSettings({
  locations,
  organizationId,
}: {
  locations: Location[]
  organizationId: string
}) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: "", address: "", city: "", phone: "", timezone: "UTC", isActive: true })
  const [loading, setLoading] = useState(false)

  function resetForm() {
    setForm({ name: "", address: "", city: "", phone: "", timezone: "UTC", isActive: true })
    setEditingId(null)
    setShowForm(false)
  }

  function startEdit(loc: Location) {
    setForm({
      name: loc.name,
      address: loc.address ?? "",
      city: loc.city ?? "",
      phone: loc.phone ?? "",
      timezone: loc.timezone,
      isActive: loc.isActive,
    })
    setEditingId(loc.id)
    setShowForm(true)
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const url = editingId ? `/api/locations/${editingId}` : "/api/locations"
    const method = editingId ? "PATCH" : "POST"
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, organizationId }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      toast.error(data.error ?? "Failed to save location")
      return
    }
    toast.success(editingId ? "Location updated" : "Location added")
    resetForm()
    router.refresh()
  }

  async function toggleActive(id: string, value: boolean) {
    const res = await fetch(`/api/locations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: value }),
    })
    if (res.ok) {
      toast.success(`Location ${value ? "activated" : "deactivated"}`)
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  async function deleteLocation(id: string) {
    const res = await fetch(`/api/locations/${id}`, { method: "DELETE" })
    if (res.ok) {
      toast.success("Location deleted", {
        duration: 6000,
        action: { label: "Undo", onClick: () => toast.info("Contact admin to restore") },
      })
      router.refresh()
    } else {
      toast.error("Failed to delete")
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Branch & Locations</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage your business locations.</p>
        </div>
        <Button onClick={() => { resetForm(); setShowForm(!showForm) }}>
          {showForm ? <><X className="w-4 h-4 mr-1" />Cancel</> : <><Plus className="w-4 h-4 mr-1" />Add location</>}
        </Button>
      </div>

      {showForm && (
        <Card className="mb-4">
          <CardContent className="p-5">
            <form onSubmit={onSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Name *</Label>
                  <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Downtown Branch" />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
                <div className="space-y-1.5 col-span-2">
                  <Label>Address</Label>
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>City</Label>
                  <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <Input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
                Active
              </label>
              <Button type="submit" disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                {editingId ? "Update location" : "Add location"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-2">
        {locations.map((loc) => (
          <Card key={loc.id}>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-muted-foreground" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium truncate">{loc.name}</p>
                  {!loc.isActive && <Badge variant="secondary" className="text-[10px]">Inactive</Badge>}
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {loc.address ? `${loc.address}` : "No address"}
                  {loc.city ? `, ${loc.city}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Switch checked={loc.isActive} onCheckedChange={(v) => toggleActive(loc.id, v)} />
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => startEdit(loc)}>
                  <Pencil className="w-3.5 h-3.5" />
                </Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete "{loc.name}"?</AlertDialogTitle>
                      <AlertDialogDescription>This will remove the location. Staff assigned to it will need reassignment.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteLocation(loc.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        ))}
        {locations.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <MapPin className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No locations yet. Add your first branch.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
