"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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

export function BusinessProfileSettings({ initialData }: { initialData: Record<string, any> }) {
  return (
    <SettingsFormWrapper
      title="Business Profile"
      description="Address, tax information, contact details, and social links."
      initialData={initialData}
      onSave={defaultSave}
      auditLink="/audit-log"
    >
      {(data, setData) => (
        <div className="space-y-5">
          {/* Tax */}
          <div className="space-y-1.5">
            <Label>Tax ID / GST / VAT</Label>
            <Input value={data.taxId ?? ""} onChange={(e) => setData("taxId", e.target.value)} placeholder="e.g. 22AAAAA0000A1Z5" />
          </div>

          {/* Address */}
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Textarea rows={2} value={data.address ?? ""} onChange={(e) => setData("address", e.target.value)} placeholder="Street address" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={data.city ?? ""} onChange={(e) => setData("city", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>State / Province</Label>
              <Input value={data.state ?? ""} onChange={(e) => setData("state", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Postal code</Label>
              <Input value={data.postalCode ?? ""} onChange={(e) => setData("postalCode", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Country</Label>
              <Input value={data.country ?? ""} onChange={(e) => setData("country", e.target.value)} />
            </div>
          </div>

          {/* Contact */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input type="tel" value={data.phone ?? ""} onChange={(e) => setData("phone", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={data.email ?? ""} onChange={(e) => setData("email", e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Website</Label>
            <Input value={data.website ?? ""} onChange={(e) => setData("website", e.target.value)} placeholder="https://..." />
          </div>

          {/* Social */}
          <div>
            <h3 className="text-sm font-semibold mb-3">Social Links</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Facebook</Label>
                <Input value={data.facebook ?? ""} onChange={(e) => setData("facebook", e.target.value)} placeholder="https://facebook.com/..." />
              </div>
              <div className="space-y-1.5">
                <Label>Instagram</Label>
                <Input value={data.instagram ?? ""} onChange={(e) => setData("instagram", e.target.value)} placeholder="https://instagram.com/..." />
              </div>
              <div className="space-y-1.5">
                <Label>Twitter / X</Label>
                <Input value={data.twitter ?? ""} onChange={(e) => setData("twitter", e.target.value)} placeholder="https://twitter.com/..." />
              </div>
              <div className="space-y-1.5">
                <Label>LinkedIn</Label>
                <Input value={data.linkedin ?? ""} onChange={(e) => setData("linkedin", e.target.value)} placeholder="https://linkedin.com/..." />
              </div>
            </div>
          </div>
        </div>
      )}
    </SettingsFormWrapper>
  )
}
