"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { z } from "zod"
import { BriefcaseBusiness, Loader2, Mail, MapPin, Palette, Phone, UserCog } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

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

const COLORS = ["#10b981", "#2563eb", "#f59e0b", "#ef4444", "#7c3aed", "#db2777", "#0891b2", "#65a30d"]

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
    <form onSubmit={onSubmit} className="space-y-6">
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
            <UserCog className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Staff profile</h2>
            <p className="text-xs text-muted-foreground">Identity, contact information, and public bio.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name *</Label>
            <Input id="name" required value={form.name} aria-invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email" className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />Email</Label>
            <Input id="email" type="email" value={form.email} aria-invalid={!!errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="For staff login if applicable" />
            {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="phone" className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />Phone</Label>
            <Input id="phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="location" className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />Location</Label>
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
          <Textarea id="bio" rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Shown on public booking page" />
        </div>
      </section>

      <section className="space-y-4 border-t pt-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Palette className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Calendar identity</h2>
            <p className="text-xs text-muted-foreground">Color coding and booking availability.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setForm({ ...form, color: c })}
              className={cn(
                "h-8 w-8 rounded-md border transition-premium focus-ring",
                form.color === c ? "scale-105 border-foreground shadow-sm" : "border-transparent hover:scale-105",
              )}
              style={{ background: c }}
              aria-label={`Color ${c}`}
            />
          ))}
        </div>
        <label className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
          <span>
            <span className="block font-medium">Active</span>
            <span className="text-xs text-muted-foreground">Available for booking and schedule assignment.</span>
          </span>
          <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
        </label>
      </section>

      <section className="space-y-4 border-t pt-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <BriefcaseBusiness className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Service assignment</h2>
            <p className="text-xs text-muted-foreground">Choose the services this staff member can deliver.</p>
          </div>
        </div>
        {services.length === 0 ? (
          <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">Create services first to assign them here.</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {services.map((s) => {
              const checked = form.serviceIds.includes(s.id)
              return (
                <label key={s.id} className={cn("flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 text-sm transition-premium hover:bg-muted/40", checked && "border-primary/40 bg-primary/5")}>
                  <span className="truncate font-medium">{s.name}</span>
                  <Switch
                    checked={checked}
                    onCheckedChange={(v) => {
                      setForm({
                        ...form,
                        serviceIds: v ? [...form.serviceIds, s.id] : form.serviceIds.filter((x) => x !== s.id),
                      })
                    }}
                  />
                </label>
              )
            })}
          </div>
        )}
      </section>

      <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.push("/staff")}>Cancel</Button>
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Create staff
        </Button>
      </div>
    </form>
  )
}
