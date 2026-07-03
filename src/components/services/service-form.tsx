"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { z } from "zod"
import { Clock, DollarSign, Globe, Loader2, Palette, Scissors, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  durationMin: z.coerce.number().int().min(5, "Min 5 minutes"),
  bufferBeforeMin: z.coerce.number().int().min(0),
  bufferAfterMin: z.coerce.number().int().min(0),
  price: z.coerce.number().min(0),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use hex format"),
  isActive: z.boolean(),
  isOnline: z.boolean(),
})

const COLORS = ["#2563eb", "#10b981", "#f59e0b", "#ef4444", "#7c3aed", "#db2777", "#0891b2", "#65a30d"]

export function ServiceForm({
  organizationId,
  categories,
}: {
  organizationId: string
  categories: { id: string; name: string }[]
}) {
  const router = useRouter()
  const [form, setForm] = useState({
    name: "",
    description: "",
    categoryId: "",
    durationMin: 60,
    bufferBeforeMin: 0,
    bufferAfterMin: 0,
    price: 0,
    color: COLORS[0],
    isActive: true,
    isOnline: true,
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
    const res = await fetch("/api/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...parsed.data, organizationId, categoryId: parsed.data.categoryId || undefined }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json()
      toast.error(data.error ?? "Failed to create service")
      return
    }
    toast.success("Service created")
    router.push("/services")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10 text-primary">
            <Scissors className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Service identity</h2>
            <p className="text-xs text-muted-foreground">Name, category, public description, and calendar color.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name *</Label>
            <Input id="name" required value={form.name} aria-invalid={!!errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="category">Category</Label>
            <Select value={form.categoryId} onValueChange={(v) => setForm({ ...form, categoryId: v })}>
              <SelectTrigger><SelectValue placeholder="Uncategorized" /></SelectTrigger>
              <SelectContent>
                {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label className="flex items-center gap-1.5"><Palette className="h-3.5 w-3.5" />Calendar color</Label>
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
          {errors.color && <p className="text-xs text-destructive">{errors.color}</p>}
        </div>
      </section>

      <section className="space-y-4 border-t pt-5">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Settings2 className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold">Scheduling and pricing</h2>
            <p className="text-xs text-muted-foreground">Duration, buffers, and default price.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="durationMin" className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />Duration *</Label>
            <Input id="durationMin" type="number" min={5} step={5} value={form.durationMin} aria-invalid={!!errors.durationMin} onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })} />
            {errors.durationMin && <p className="text-xs text-destructive">{errors.durationMin}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="price" className="flex items-center gap-1.5"><DollarSign className="h-3.5 w-3.5" />Price *</Label>
            <Input id="price" type="number" min={0} step={0.01} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bufferBeforeMin">Buffer before</Label>
            <Input id="bufferBeforeMin" type="number" min={0} step={5} value={form.bufferBeforeMin} onChange={(e) => setForm({ ...form, bufferBeforeMin: Number(e.target.value) })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bufferAfterMin">Buffer after</Label>
            <Input id="bufferAfterMin" type="number" min={0} step={5} value={form.bufferAfterMin} onChange={(e) => setForm({ ...form, bufferAfterMin: Number(e.target.value) })} />
          </div>
        </div>
      </section>

      <section className="space-y-3 border-t pt-5">
        <label className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
          <span>
            <span className="block font-medium">Active</span>
            <span className="text-xs text-muted-foreground">Allow staff to schedule this service.</span>
          </span>
          <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
        </label>
        <label className="flex items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3 text-sm">
          <span>
            <span className="flex items-center gap-1.5 font-medium"><Globe className="h-3.5 w-3.5" />Available online</span>
            <span className="text-xs text-muted-foreground">Show this service on the public booking page.</span>
          </span>
          <Switch checked={form.isOnline} onCheckedChange={(v) => setForm({ ...form, isOnline: v })} />
        </label>
      </section>

      <div className="flex flex-col-reverse gap-2 border-t pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => router.push("/services")}>Cancel</Button>
        <Button type="submit" disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Create service
        </Button>
      </div>
    </form>
  )
}
