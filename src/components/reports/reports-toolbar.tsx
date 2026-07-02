"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

const PRESETS = [
  { id: "today", label: "Today" },
  { id: "7d", label: "Last 7 days" },
  { id: "30d", label: "Last 30 days" },
  { id: "90d", label: "Last 90 days" },
  { id: "custom", label: "Custom range" },
]

export function ReportsToolbar({
  currentRange,
  currentFrom,
  currentTo,
}: {
  currentRange: string
  currentFrom?: string
  currentTo?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [showCustom, setShowCustom] = useState(currentRange === "custom")
  const [from, setFrom] = useState(currentFrom ?? "")
  const [to, setTo] = useState(currentTo ?? "")

  function setRange(range: string) {
    const p = new URLSearchParams(params.toString())
    if (range === "custom") {
      p.set("range", "custom")
      setShowCustom(true)
      return
    }
    p.delete("from")
    p.delete("to")
    p.set("range", range)
    setShowCustom(false)
    router.push(`${pathname}?${p.toString()}`)
  }

  function applyCustom() {
    if (!from || !to) return
    const p = new URLSearchParams(params.toString())
    p.set("range", "custom")
    p.set("from", from)
    p.set("to", to)
    router.push(`${pathname}?${p.toString()}`)
  }

  const activePreset = PRESETS.find(p => p.id === currentRange)

  return (
    <div className="sticky top-14 z-20 bg-background/95 backdrop-blur border-b -mx-4 px-4 py-2.5 mb-4 flex items-center gap-2">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm">
            <Calendar className="w-3.5 h-3.5 mr-1" />
            {activePreset?.label ?? "Last 30 days"}
            <ChevronDown className="w-3 h-3 ml-1 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56" align="start">
          <div className="space-y-1">
            {PRESETS.map(p => (
              <button
                key={p.id}
                onClick={() => setRange(p.id)}
                className={cn(
                  "w-full text-left px-3 py-1.5 rounded-md text-sm transition-colors",
                  currentRange === p.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {showCustom && (
        <div className="flex items-center gap-1.5">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-36 text-xs" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-36 text-xs" />
          <Button size="sm" onClick={applyCustom} disabled={!from || !to}>Apply</Button>
        </div>
      )}

      <div className="ml-auto text-xs text-muted-foreground hidden sm:block">
        Comparing vs. previous period
      </div>
    </div>
  )
}
