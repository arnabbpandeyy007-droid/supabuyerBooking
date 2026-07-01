"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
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

export function AppointmentRulesSettings({ initialData }: { initialData: Record<string, any> }) {
  return (
    <SettingsFormWrapper
      title="Appointment Rules"
      description="Buffer times, slot duration, booking window, cancellation policy, and deposits."
      initialData={initialData}
      onSave={defaultSave}
      auditLink="/audit-log"
    >
      {(data, setData) => (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Slot duration (minutes)</Label>
              <Select value={String(data.slotDurationMin)} onValueChange={(v) => setData("slotDurationMin", parseInt(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 min</SelectItem>
                  <SelectItem value="30">30 min</SelectItem>
                  <SelectItem value="45">45 min</SelectItem>
                  <SelectItem value="60">60 min</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Grid increment for the calendar</p>
            </div>
            <div className="space-y-1.5">
              <Label>Buffer between appointments (min)</Label>
              <Input type="number" min={0} step={5} value={data.bufferBetweenApptsMin} onChange={(e) => setData("bufferBetweenApptsMin", parseInt(e.target.value) || 0)} />
            </div>
            <div className="space-y-1.5">
              <Label>Booking lead time (min)</Label>
              <Input type="number" min={0} step={15} value={data.bookingLeadTimeMin} onChange={(e) => setData("bookingLeadTimeMin", parseInt(e.target.value) || 0)} />
              <p className="text-xs text-muted-foreground">Minimum time before a slot can be booked</p>
            </div>
            <div className="space-y-1.5">
              <Label>Max advance booking (days)</Label>
              <Input type="number" min={1} value={data.bookingMaxAdvanceDays} onChange={(e) => setData("bookingMaxAdvanceDays", parseInt(e.target.value) || 60)} />
            </div>
            <div className="space-y-1.5">
              <Label>Cancellation policy (hours before)</Label>
              <Input type="number" min={0} value={data.cancellationPolicyHours} onChange={(e) => setData("cancellationPolicyHours", parseInt(e.target.value) || 0)} />
              <p className="text-xs text-muted-foreground">Customer can cancel free of charge before this</p>
            </div>
            <div className="space-y-1.5">
              <Label>Reminder schedule (hours before)</Label>
              <Input value={data.reminderLeadHours} onChange={(e) => setData("reminderLeadHours", e.target.value)} placeholder="24,2" />
              <p className="text-xs text-muted-foreground">Comma-separated hours</p>
            </div>
          </div>

          {/* Deposit */}
          <div className="rounded-lg border p-4 space-y-3">
            <label className="flex items-center justify-between">
              <div>
                <span className="text-sm font-medium">Require deposit</span>
                <p className="text-xs text-muted-foreground">Hold a slot only once deposit is paid</p>
              </div>
              <Switch checked={data.requireDeposit} onCheckedChange={(v) => setData("requireDeposit", v)} />
            </label>
            {data.requireDeposit && (
              <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                <div className="space-y-1.5">
                  <Label>Deposit type</Label>
                  <Select value={data.depositType} onValueChange={(v) => setData("depositType", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fixed">Fixed amount</SelectItem>
                      <SelectItem value="percentage">Percentage (%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{data.depositType === "percentage" ? "Percentage (%)" : "Amount"}</Label>
                  <Input type="number" min={0} step={0.01} value={data.depositAmount} onChange={(e) => setData("depositAmount", parseFloat(e.target.value) || 0)} />
                </div>
              </div>
            )}
          </div>

          {/* Customer permissions */}
          <div className="rounded-lg border p-4 space-y-3">
            <h3 className="text-sm font-semibold">Customer permissions</h3>
            <label className="flex items-center justify-between">
              <span className="text-sm">Allow customers to cancel their own bookings</span>
              <Switch checked={data.allowCustomerCancel} onCheckedChange={(v) => setData("allowCustomerCancel", v)} />
            </label>
            <label className="flex items-center justify-between">
              <span className="text-sm">Allow customers to reschedule their own bookings</span>
              <Switch checked={data.allowCustomerReschedule} onCheckedChange={(v) => setData("allowCustomerReschedule", v)} />
            </label>
          </div>
        </div>
      )}
    </SettingsFormWrapper>
  )
}
