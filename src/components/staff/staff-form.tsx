"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { z } from "zod"
import { useMutation } from "@tanstack/react-query"
import { Loader2 } from "lucide-react"

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  bio: z.string().optional(),
  locationId: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isActive: z.boolean(),
  serviceIds: z.array(z.string()),
})

const COLORS = ["#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"]

export function StaffForm({
  organizationId,
  services,
  locations,
}: {
  organizationId: string
  services: { id: string; name: string }[]
  locations: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    bio: "",
    locationId: "",
    color: COLORS[0],
    isActive: true,
    serviceIds: [] as string[],
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const parsed = schema.safeParse(form)
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const issue of parsed.error.issues) errs[issue.path[0] as string] = issue.message
      setErrors(errs)
      return
    }
    setErrors({})
    setLoading(true)
    const res = await fetch("/api/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...parsed.data, organizationId, email: parsed.data.email || undefined, locationId: parsed.data.locationId || undefined }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json()
      toast.error(data.error ?? "Failed to create staff")
      return
    }
    toast.success("Staff member added")
    router.push("/staff")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Name *</Label>
          <Input id="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email (optional)</Label>
          <Input id="email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="For staff login if applicable" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone (optional)</Label>
          <Input id="phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="location">Location</Label>
          <Select value={form.locationId} onValueChange={(v) => setForm({ ...form, locationId: v })}>
            <SelectTrigger><SelectValue placeholder="No specific location" /></SelectTrigger>
            <SelectContent>
              {locations.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bio">Bio</Label>
        <Textarea id="bio" rows={2} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Shown on public booking page" />
      </div>

      <div className="space-y-1.5">
        <Label>Calendar color</Label>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setForm({ ...form, color: c })}
              className="w-8 h-8 rounded-md border-2 transition-all"
              style={{ background: c, borderColor: form.color === c ? "var(--foreground)" : "transparent" }}
              aria-label={`Color ${c}`}
            />
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Services this staff can deliver</Label>
        {services.length === 0 ? (
          <p className="text-sm text-muted-foreground">Create services first to assign them here.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {services.map((s) => {
              const checked = form.serviceIds.includes(s.id)
              return (
                <label key={s.id} className="flex items-center gap-2 p-2 border rounded-md cursor-pointer hover:bg-muted/40">
                  <Switch
                    checked={checked}
                    onCheckedChange={(v) => {
                      setForm({
                        ...form,
                        serviceIds: v ? [...form.serviceIds, s.id] : form.serviceIds.filter((x) => x !== s.id),
                      })
                    }}
                  />
                  <span className="text-sm">{s.name}</span>
                </label>
              )
            })}
          </div>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm pt-2">
        <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
        Active (available for booking)
      </label>

      <div className="flex gap-2 pt-4">
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
          Create staff
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/staff")}>Cancel</Button>
      </div>
    </form>
  )
}
