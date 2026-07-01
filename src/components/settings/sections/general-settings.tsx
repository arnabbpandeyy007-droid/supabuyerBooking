"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SettingsFormWrapper } from "../settings-form-wrapper"

const TIMEZONES = [
  "UTC", "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Madrid",
  "Asia/Dubai", "Asia/Kolkata", "Asia/Karachi", "Asia/Singapore", "Asia/Shanghai", "Asia/Tokyo",
  "Australia/Sydney", "Pacific/Auckland",
]

const CURRENCIES = ["USD", "EUR", "GBP", "INR", "AUD", "CAD", "SGD", "AED", "JPY", "CNY", "BRL", "ZAR"]
const DATE_FORMATS = ["MMM d, yyyy", "d MMM yyyy", "MM/dd/yyyy", "dd/MM/yyyy", "yyyy-MM-dd", "EEEE, MMM d"]
const TIME_FORMATS = ["h:mm a", "HH:mm"]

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

export function GeneralSettings({ initialData }: { initialData: Record<string, any> }) {
  return (
    <SettingsFormWrapper
      title="General Settings"
      description="Business name, timezone, currency, and date/time formats."
      initialData={initialData}
      onSave={defaultSave}
      auditLink="/audit-log"
    >
      {(data, setData) => (
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label>Business name</Label>
            <Input value={data.orgName ?? ""} onChange={(e) => setData("orgName", e.target.value)} placeholder="Acme Beauty Studio" />
          </div>

          <div className="space-y-1.5">
            <Label>Logo URL</Label>
            <Input value={data.logoUrl ?? ""} onChange={(e) => setData("logoUrl", e.target.value)} placeholder="https://..." />
            <p className="text-xs text-muted-foreground">Paste a URL to your logo. File upload coming soon.</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Timezone</Label>
              <Select value={data.timezone} onValueChange={(v) => setData("timezone", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {TIMEZONES.map((tz) => <SelectItem key={tz} value={tz}>{tz.replace(/_/g, " ")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select value={data.currency} onValueChange={(v) => setData("currency", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Language</Label>
              <Select value={data.language} onValueChange={(v) => setData("language", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="es">Español</SelectItem>
                  <SelectItem value="fr">Français</SelectItem>
                  <SelectItem value="de">Deutsch</SelectItem>
                  <SelectItem value="pt">Português</SelectItem>
                  <SelectItem value="hi">हिन्दी</SelectItem>
                  <SelectItem value="ar">العربية</SelectItem>
                  <SelectItem value="zh">中文</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Date format</Label>
              <Select value={data.dateFormat} onValueChange={(v) => setData("dateFormat", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DATE_FORMATS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Time format</Label>
              <Select value={data.timeFormat} onValueChange={(v) => setData("timeFormat", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TIME_FORMATS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      )}
    </SettingsFormWrapper>
  )
}
