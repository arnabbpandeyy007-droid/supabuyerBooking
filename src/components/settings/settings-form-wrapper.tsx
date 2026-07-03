"use client"

import { useCallback, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { History, Loader2, RotateCcw, Save } from "lucide-react"
import { Button } from "@/components/ui/button"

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
  initialData: Record<string, any>
  onSave: (data: Record<string, any>) => Promise<{ ok: boolean; error?: string }>
  children: (data: Record<string, any>, setData: (key: string, value: any) => void) => React.ReactNode
  auditLink?: string
}) {
  const router = useRouter()
  const [data, setDataState] = useState<Record<string, any>>(initialData)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  const setData = useCallback((key: string, value: any) => {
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
    <div className="mx-auto w-full max-w-4xl p-4 md:p-6 lg:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold md:text-3xl">{title}</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
      </div>

      <div className="surface-panel p-5 md:p-6">
        {children(data, setData)}
      </div>

      <div className="sticky bottom-0 -mx-4 mt-8 flex items-center justify-between border-t bg-background/90 px-4 py-3 backdrop-blur md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-2">
          {dirty && <span className="rounded-full bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">Unsaved changes</span>}
        </div>
        <div className="flex items-center gap-2">
          {auditLink && (
            <Button variant="ghost" size="sm" asChild>
              <Link href={auditLink}><History className="h-3.5 w-3.5" />Audit</Link>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={handleReset} disabled={!dirty || saving}>
            <RotateCcw className="h-3.5 w-3.5" />Reset
          </Button>
          <Button size="sm" onClick={handleSave} disabled={!dirty || saving}>
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  )
}
