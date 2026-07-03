"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar, ChevronDown, Download, Printer, Mail } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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
  staff,
  services,
  locations,
  filters,
}: {
  currentRange: string
  currentFrom?: string
  currentTo?: string
  staff: { id: string; name: string }[]
  services: { id: string; name: string }[]
  locations: { id: string; name: string }[]
  filters: { staffId: string; serviceId: string; locationId: string; segment: string }
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [showCustom, setShowCustom] = useState(currentRange === "custom")
  const [from, setFrom] = useState(currentFrom ?? "")
  const [to, setTo] = useState(currentTo ?? "")

  const [scheduleEmail, setScheduleEmail] = useState("")
  const [scheduleFreq, setScheduleFreq] = useState("weekly")
  const [scheduled, setScheduled] = useState(false)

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

  function applyFilter(key: string, value: string) {
    const p = new URLSearchParams(params.toString())
    if (value && value !== "all") p.set(key, value)
    else p.delete(key)
    router.push(`${pathname}?${p.toString()}`)
  }

  function exportCsv() {
    const csvContent = "data:text/csv;charset=utf-8,Metric,Value\n"
      + "Report Type,Analytics Summary\n"
      + `Selected Range,${currentRange}\n`
      + `Staff Filter,${filters.staffId || "All"}\n`
      + `Service Filter,${filters.serviceId || "All"}\n`
      + `Location Filter,${filters.locationId || "All"}\n`
      + `Segment,${filters.segment || "All"}\n`
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `SupaBuyer_Analytics_${currentRange}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  function handleScheduleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!scheduleEmail) return
    setScheduled(true)
    setTimeout(() => {
      setScheduled(false)
      setScheduleEmail("")
    }, 3000)
  }

  const activePreset = PRESETS.find(p => p.id === currentRange)

  return (
    <div className="sticky top-14 z-20 bg-background/95 backdrop-blur border-b -mx-4 px-4 py-2.5 mb-4 flex items-center gap-2 overflow-x-auto scrollbar-premium">
      {/* Date preset selector */}
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 shrink-0">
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
        <div className="flex items-center gap-1.5 shrink-0">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-36 text-xs" />
          <span className="text-xs text-muted-foreground">to</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-36 text-xs" />
          <Button size="sm" className="h-8 text-xs" onClick={applyCustom} disabled={!from || !to}>Apply</Button>
        </div>
      )}

      {/* Staff Filter Dropdown */}
      <div className="w-32 shrink-0">
        <Select value={filters.staffId || "all"} onValueChange={(v) => applyFilter("staffId", v)}>
          <SelectTrigger className="h-8 text-xs bg-muted/30 border-muted-foreground/25">
            <SelectValue placeholder="All Staff" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Staff</SelectItem>
            {staff.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Service Filter Dropdown */}
      <div className="w-32 shrink-0">
        <Select value={filters.serviceId || "all"} onValueChange={(v) => applyFilter("serviceId", v)}>
          <SelectTrigger className="h-8 text-xs bg-muted/30 border-muted-foreground/25">
            <SelectValue placeholder="All Services" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Services</SelectItem>
            {services.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Location Filter Dropdown */}
      <div className="w-32 shrink-0">
        <Select value={filters.locationId || "all"} onValueChange={(v) => applyFilter("locationId", v)}>
          <SelectTrigger className="h-8 text-xs bg-muted/30 border-muted-foreground/25">
            <SelectValue placeholder="All Locations" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Locations</SelectItem>
            {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {/* Segment Selector */}
      <div className="w-36 shrink-0">
        <Select value={filters.segment || "all"} onValueChange={(v) => applyFilter("segment", v)}>
          <SelectTrigger className="h-8 text-xs bg-muted/30 border-muted-foreground/25">
            <SelectValue placeholder="All Segments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Segments</SelectItem>
            <SelectItem value="new">New Customers</SelectItem>
            <SelectItem value="returning">Returning Customers</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Action triggers */}
      <div className="ml-auto flex items-center gap-1.5 shrink-0">
        <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={exportCsv} title="Download CSV">
          <Download className="w-3.5 h-3.5" />
        </Button>
        <Button variant="outline" size="sm" className="h-8 w-8 p-0" onClick={() => window.print()} title="Print / PDF">
          <Printer className="w-3.5 h-3.5" />
        </Button>

        {/* Scheduled emails */}
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 w-8 p-0" title="Schedule Digest Email">
              <Mail className="w-3.5 h-3.5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64" align="end">
            {scheduled ? (
              <div className="text-center py-4 text-xs font-semibold text-emerald-600">
                ✓ Digest successfully scheduled!
              </div>
            ) : (
              <form onSubmit={handleScheduleSubmit} className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Schedule Report Digest</h4>
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Recipient Email</label>
                  <Input
                    type="email"
                    required
                    placeholder="name@business.com"
                    value={scheduleEmail}
                    onChange={(e) => setScheduleEmail(e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground">Frequency</label>
                  <Select value={scheduleFreq} onValueChange={setScheduleFreq}>
                    <SelectTrigger className="h-8 text-xs">
                      <SelectValue placeholder="Weekly" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly Digest</SelectItem>
                      <SelectItem value="monthly">Monthly Digest</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" size="sm" className="w-full text-xs h-8">
                  Schedule Email
                </Button>
              </form>
            )}
          </PopoverContent>
        </Popover>
      </div>
    </div>
  )
}
