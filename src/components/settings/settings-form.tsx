"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { z } from "zod"

const schema = z.object({
  bookingLeadTimeMin: z.coerce.number().int().min(0),
  bookingMaxAdvanceDays: z.coerce.number().int().min(1),
  cancellationPolicyHours: z.coerce.number().int().min(0),
  bufferBetweenApptsMin: z.coerce.number().int().min(0),
  requireDeposit: z.boolean(),
  depositAmount: z.coerce.number().min(0),
  allowCustomerCancel: z.boolean(),
  allowCustomerReschedule: z.boolean(),
  reminderLeadHours: z.string(),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
})

type Settings = {
  bookingLeadTimeMin: number
  bookingMaxAdvanceDays: number
  cancellationPolicyHours: number
  bufferBetweenApptsMin: number
  requireDeposit: boolean
  depositAmount: number
  allowCustomerCancel: boolean
  allowCustomerReschedule: boolean
  reminderLeadHours: string
  brandColor: string
} | null

export function SettingsForm({ organizationId, settings }: { organizationId: string; settings: Settings }) {
  const router = useRouter()
  const [form, setForm] = useState({
    bookingLeadTimeMin: settings?.bookingLeadTimeMin ?? 0,
    bookingMaxAdvanceDays: settings?.bookingMaxAdvanceDays ?? 60,
    cancellationPolicyHours: settings?.cancellationPolicyHours ?? 24,
    bufferBetweenApptsMin: settings?.bufferBetweenApptsMin ?? 0,
    requireDeposit: settings?.requireDeposit ?? false,
    depositAmount: settings?.depositAmount ?? 0,
    allowCustomerCancel: settings?.allowCustomerCancel ?? true,
    allowCustomerReschedule: settings?.allowCustomerReschedule ?? true,
    reminderLeadHours: settings?.reminderLeadHours ?? "24,2",
    brandColor: settings?.brandColor ?? "#0f172a",
  })
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const parsed = schema.safeParse(form)
    if (!parsed.success) {
      toast.error("Invalid input — check your values")
      return
    }
    setLoading(true)
    const res = await fetch(`/api/settings`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    })
    setLoading(false)
    if (!res.ok) {
      toast.error("Failed to save settings")
      return
    }
    toast.success("Settings saved")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="bookingLeadTimeMin">Booking lead time (min)</Label>
          <Input id="bookingLeadTimeMin" type="number" min={0} value={form.bookingLeadTimeMin} onChange={(e) => setForm({ ...form, bookingLeadTimeMin: Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bookingMaxAdvanceDays">Max advance booking (days)</Label>
          <Input id="bookingMaxAdvanceDays" type="number" min={1} value={form.bookingMaxAdvanceDays} onChange={(e) => setForm({ ...form, bookingMaxAdvanceDays: Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cancellationPolicyHours">Cancellation policy (hours before)</Label>
          <Input id="cancellationPolicyHours" type="number" min={0} value={form.cancellationPolicyHours} onChange={(e) => setForm({ ...form, cancellationPolicyHours: Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="bufferBetweenApptsMin">Buffer between appts (min)</Label>
          <Input id="bufferBetweenApptsMin" type="number" min={0} value={form.bufferBetweenApptsMin} onChange={(e) => setForm({ ...form, bufferBetweenApptsMin: Number(e.target.value) })} />
        </div>
        <div className="space-y-1.5 col-span-2">
          <Label htmlFor="reminderLeadHours">Reminder lead times (hours, comma-separated)</Label>
          <Input id="reminderLeadHours" value={form.reminderLeadHours} onChange={(e) => setForm({ ...form, reminderLeadHours: e.target.value })} placeholder="24,2" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="brandColor">Brand color</Label>
          <div className="flex gap-2">
            <input type="color" value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} className="w-10 h-9 rounded border" />
            <Input value={form.brandColor} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} />
          </div>
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t">
        <label className="flex items-center justify-between gap-2 text-sm">
          <span>Require deposit at booking</span>
          <Switch checked={form.requireDeposit} onCheckedChange={(v) => setForm({ ...form, requireDeposit: v })} />
        </label>
        {form.requireDeposit && (
          <div className="space-y-1.5">
            <Label htmlFor="depositAmount">Deposit amount</Label>
            <Input id="depositAmount" type="number" min={0} step={0.01} value={form.depositAmount} onChange={(e) => setForm({ ...form, depositAmount: Number(e.target.value) })} />
          </div>
        )}
        <label className="flex items-center justify-between gap-2 text-sm">
          <span>Allow customer-initiated cancellation</span>
          <Switch checked={form.allowCustomerCancel} onCheckedChange={(v) => setForm({ ...form, allowCustomerCancel: v })} />
        </label>
        <label className="flex items-center justify-between gap-2 text-sm">
          <span>Allow customer-initiated rescheduling</span>
          <Switch checked={form.allowCustomerReschedule} onCheckedChange={(v) => setForm({ ...form, allowCustomerReschedule: v })} />
        </label>
      </div>

      <Button type="submit" disabled={loading}>{loading ? "Saving…" : "Save settings"}</Button>
    </form>
  )
}
