"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Loader2, Save, RotateCcw, History } from "lucide-react"
import Link from "next/link"

type SaveableField = string | number | boolean | null

export function SettingsFormWrapper({
  title,
  description,
  initialData,
  onSave,
  children,
  auditLink,
}: {
  title: string
  description: string
  initialData: Record<string, SaveableField>
  onSave: (data: Record<string, SaveableField>) => Promise<{ ok: boolean; error?: string }>
  children: (data: Record<string, SaveableField>, setData: (key: string, value: SaveableField) => void) => React.ReactNode
  auditLink?: string
}) {
  const router = useRouter()
  const [data, setDataState] = useState<Record<string, SaveableField>>(initialData)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  const setData = useCallback((key: string, value: SaveableField) => {
    setDataState((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
  }, [])

  async function handleSave() {
    setSaving(true)
    const result = await onSave(data)
    setSaving(false)
    if (result.ok) {
      toast.success("Settings saved", {
        duration: 5000,
        action: auditLink ? {
          label: "View audit log",
          onClick: () => router.push(auditLink),
        } : undefined,
      })
      setDirty(false)
    } else {
      toast.error(result.error ?? "Failed to save")
    }
  }

  function handleReset() {
    setDataState(initialData)
    setDirty(false)
    toast.info("Changes discarded")
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground mt-1">{description}</p>
      </div>

      {/* Form */}
      {children(data, setData)}

      {/* Action bar */}
      <div className="sticky bottom-0 -mx-6 px-6 py-3 mt-8 border-t bg-background/95 backdrop-blur flex items-center justify-between">
        <div className="flex items-center gap-2">
          {dirty && <span className="text-xs text-amber-600">● Unsaved changes</span>}
        </div>
        <div className="flex items-center gap-2">
          {auditLink && (
            <Button variant="ghost" size="sm" asChild>
              <Link href={auditLink}><History className="w-3.5 h-3.5 mr-1" />Audit</Link>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleReset} disabled={!dirty || saving}>
            <RotateCcw className="w-3.5 h-3.5 mr-1" />Reset
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
            {saving ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  )
}
