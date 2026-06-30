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

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4", "#84cc16"]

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
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="name">Name *</Label>
          <Input id="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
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
        <Textarea id="description" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="durationMin">Duration (min) *</Label>
          <Input id="durationMin" type="number" min={5} step={5} value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: Number(e.target.value) })} />
          {errors.durationMin && <p className="text-xs text-destructive">{errors.durationMin}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="price">Price *</Label>
          <Input id="price" type="number" min={0} step={0.01} value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bufferBeforeMin">Buffer before (min)</Label>
          <Input id="bufferBeforeMin" type="number" min={0} step={5} value={form.bufferBeforeMin} onChange={(e) => setForm({ ...form, bufferBeforeMin: Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bufferAfterMin">Buffer after (min)</Label>
          <Input id="bufferAfterMin" type="number" min={0} step={5} value={form.bufferAfterMin} onChange={(e) => setForm({ ...form, bufferAfterMin: Number(e.target.value) })} />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Color</Label>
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

      <div className="flex flex-col sm:flex-row gap-4 pt-2">
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
          Active
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={form.isOnline} onCheckedChange={(v) => setForm({ ...form, isOnline: v })} />
          Available online
        </label>
      </div>

      <div className="flex gap-2 pt-4">
        <Button type="submit" disabled={loading}>{loading ? "Saving…" : "Create service"}</Button>
        <Button type="button" variant="outline" onClick={() => router.push("/services")}>Cancel</Button>
      </div>
    </form>
  )
}
