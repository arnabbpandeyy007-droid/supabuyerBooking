"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Loader2, Clock, ChevronDown, ChevronRight, CalendarOff } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

type WorkingHours = {
  id: string
  dayOfWeek: number
  startTime: string
  endTime: string
  isWorking: boolean
}

type Staff = {
  id: string
  name: string
  color: string
  workingHours: WorkingHours[]
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export function WorkingHoursSettings({ staff }: { staff: Staff[] }) {
  const router = useRouter()
  const [expanded, setExpanded] = useState<string | null>(staff[0]?.id ?? null)

  return (
    <div className="max-w-3xl mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">Working Hours & Holidays</h1>
          <p className="text-sm text-muted-foreground mt-1">Set each staff member's weekly schedule and manage business closures.</p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/settings/blackout-dates">
            <CalendarOff className="w-4 h-4 mr-1" />Blackout dates
          </Link>
        </Button>
      </div>

      <div className="space-y-2">
        {staff.map((s) => {
          const isOpen = expanded === s.id
          const workingDays = s.workingHours.filter((w) => w.isWorking).length
          return (
            <Card key={s.id}>
              <button
                onClick={() => setExpanded(isOpen ? null : s.id)}
                className="w-full flex items-center gap-3 p-4 text-left"
              >
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-medium shrink-0" style={{ background: s.color }}>
                  {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{workingDays} days working</p>
                </div>
                <Badge variant="outline" className="text-[10px]">{s.workingHours.length} slots</Badge>
                {isOpen ? <ChevronDown className="w-4 h-4 text-muted-foreground" /> : <ChevronRight className="w-4 h-4 text-muted-foreground" />}
              </button>
              {isOpen && (
                <CardContent className="pt-0 border-t">
                  <WorkingHoursEditor staffId={s.id} hours={s.workingHours} />
                </CardContent>
              )}
            </Card>
          )
        })}
        {staff.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <Clock className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No staff members yet. Add staff to configure working hours.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

function WorkingHoursEditor({ staffId, hours }: { staffId: string; hours: WorkingHours[] }) {
  const router = useRouter()
  const [saving, setSaving] = useState<string | null>(null)

  // Build a map of day -> hours
  const hoursByDay = new Map<number, WorkingHours>()
  for (const h of hours) hoursByDay.set(h.dayOfWeek, h)

  async function updateHours(dayOfWeek: number, field: "startTime" | "endTime" | "isWorking", value: string | boolean) {
    const existing = hoursByDay.get(dayOfWeek)
    if (!existing) return
    setSaving(`${dayOfWeek}-${field}`)
    const res = await fetch(`/api/working-hours/${existing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: value }),
    })
    setSaving(null)
    if (res.ok) {
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  return (
    <div className="space-y-2 pt-3">
      {DAYS.map((day, idx) => {
        const h = hoursByDay.get(idx)
        if (!h) {
          return (
            <div key={idx} className="flex items-center gap-3 py-1.5 text-sm">
              <span className="w-24 text-muted-foreground">{day}</span>
              <span className="text-xs text-muted-foreground italic">Not configured</span>
            </div>
          )
        }
        return (
          <div key={idx} className="flex items-center gap-3 py-1.5">
            <Switch checked={h.isWorking} onCheckedChange={(v) => updateHours(idx, "isWorking", v)} />
            <span className={cn("w-24 text-sm", !h.isWorking && "text-muted-foreground")}>{day}</span>
            <Input
              type="time"
              value={h.startTime}
              onChange={(e) => updateHours(idx, "startTime", e.target.value)}
              disabled={!h.isWorking}
              className="w-28 h-8 text-sm"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="time"
              value={h.endTime}
              onChange={(e) => updateHours(idx, "endTime", e.target.value)}
              disabled={!h.isWorking}
              className="w-28 h-8 text-sm"
            />
            {saving === `${idx}-startTime` || saving === `${idx}-endTime` || saving === `${idx}-isWorking` ? (
              <Loader2 className="w-3 h-3 animate-spin text-muted-foreground" />
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
