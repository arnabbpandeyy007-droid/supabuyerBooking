"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { SettingsFormWrapper } from "../settings-form-wrapper"

async function defaultSave(data: Record<string, any>): Promise<{ ok: boolean; error?: string }> {
  const res = await fetch("/api/settings", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  })
  if (!res.ok) {
    const d = await res.json().catch(() => ({}))
    return { ok: false, error: d.error ?? "Failed to save" }
  }
  return { ok: true }
}

export function OnlineBookingSettings({ initialData }: { initialData: Record<string, any> }) {
  return (
    <SettingsFormWrapper
      title="Online Booking"
      description="Public booking page, approval rules, and booking limits."
      initialData={initialData}
      onSave={defaultSave}
      auditLink="/audit-log"
    >
      {(data, setData) => (
        <div className="space-y-5">
          <div className="rounded-lg border p-4 space-y-3">
            <label className="flex items-center justify-between">
              <div>
                <span className="text-sm font-medium">Enable public booking page</span>
                <p className="text-xs text-muted-foreground">Allow customers to book online without logging in</p>
              </div>
              <Switch checked={data.publicBookingEnabled} onCheckedChange={(v) => setData("publicBookingEnabled", v)} />
            </label>
            <label className="flex items-center justify-between">
              <div>
                <span className="text-sm font-medium">Require staff approval</span>
                <p className="text-xs text-muted-foreground">Bookings start as "pending" until a staff member confirms</p>
              </div>
              <Switch checked={data.requireApproval} onCheckedChange={(v) => setData("requireApproval", v)} />
            </label>
          </div>

          <div className="space-y-1.5">
            <Label>Booking page title</Label>
            <Input value={data.bookingPageTitle ?? ""} onChange={(e) => setData("bookingPageTitle", e.target.value)} placeholder="Book your appointment" />
          </div>

          <div className="space-y-1.5">
            <Label>Booking page description</Label>
            <Textarea rows={3} value={data.bookingPageDescription ?? ""} onChange={(e) => setData("bookingPageDescription", e.target.value)} placeholder="Tell customers what to expect..." />
          </div>

          <div className="space-y-1.5">
            <Label>Max bookings per day</Label>
            <Input type="number" min={0} value={data.maxBookingsPerDay} onChange={(e) => setData("maxBookingsPerDay", parseInt(e.target.value) || 0)} />
            <p className="text-xs text-muted-foreground">0 = unlimited</p>
          </div>
        </div>
      )}
    </SettingsFormWrapper>
  )
}
