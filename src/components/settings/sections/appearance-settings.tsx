"use client"

import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { useTheme } from "@/components/providers/theme-provider"
import { SettingsFormWrapper } from "../settings-form-wrapper"
import { useState } from "react"

const PRESET_COLORS = [
  "#6366F1", // indigo
  "#3B82F6", // blue
  "#0EA5E9", // sky
  "#10B981", // emerald
  "#F59E0B", // amber
  "#EF4444", // red
  "#EC4899", // pink
  "#8B5CF6", // violet
  "#14B8A6", // teal
  "#84CC16", // lime
]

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

export function AppearanceSettings({ initialData }: { initialData: Record<string, any> }) {
  const { theme, setTheme } = useTheme()
  const [selectedTheme, setSelectedTheme] = useState(initialData.theme ?? "system")

  function handleThemeChange(t: string) {
    setSelectedTheme(t)
    setTheme(t as "light" | "dark" | "system")
  }

  return (
    <SettingsFormWrapper
      title="Appearance"
      description="Theme, brand colors, and visual preferences."
      initialData={{ ...initialData, theme: selectedTheme }}
      onSave={async (data) => {
        setTheme(data.theme as "light" | "dark" | "system")
        return defaultSave(data)
      }}
      auditLink="/audit-log"
    >
      {(data, setData) => (
        <div className="space-y-6">
          {/* Theme */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Theme</h3>
              <p className="text-xs text-muted-foreground">Choose light, dark, or system-following mode</p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(["light", "dark", "system"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => { setData("theme", t); handleThemeChange(t) }}
                  className={`p-4 rounded-lg border-2 transition-all capitalize ${selectedTheme === t ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"}`}
                >
                  <div className={`w-full h-12 rounded mb-2 ${t === "light" ? "bg-white border" : t === "dark" ? "bg-slate-900" : "bg-gradient-to-r from-white to-slate-900 border"}`} />
                  <span className="text-sm font-medium">{t}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Brand color */}
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold">Brand color</h3>
              <p className="text-xs text-muted-foreground">Used for buttons, links, and highlights</p>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={data.brandColor}
                onChange={(e) => setData("brandColor", e.target.value)}
                className="w-12 h-12 rounded-lg border cursor-pointer"
              />
              <input
                type="text"
                value={data.brandColor}
                onChange={(e) => setData("brandColor", e.target.value)}
                className="w-32 font-mono text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setData("brandColor", c)}
                  className={`w-8 h-8 rounded-md border-2 transition-all ${data.brandColor === c ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ background: c }}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </SettingsFormWrapper>
  )
}
