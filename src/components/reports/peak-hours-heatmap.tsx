"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const HOURS = ["8a", "9a", "10a", "11a", "12p", "1p", "2p", "3p", "4p", "5p", "6p", "7p", "8p"]

function getIntensity(count: number, max: number): number {
  if (max === 0 || count === 0) return 0
  return Math.min(1, count / max)
}

export function PeakHoursHeatmap({ data }: { data: number[][] }) {
  const max = Math.max(1, ...data.flat())

  return (
    <Card className="shadow-premium">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Peak Hours Heatmap</CardTitle>
        <p className="text-xs text-muted-foreground">Booking density by day of week × hour. Darker = busier.</p>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="min-w-[500px]">
          {/* Hour labels */}
          <div className="flex gap-0.5 ml-10 mb-1">
            {HOURS.map((h, i) => (
              <div key={i} className="w-8 text-center text-[9px] text-muted-foreground">{h}</div>
            ))}
          </div>
          {/* Grid */}
          {DAYS.map((day, dayIdx) => (
            <div key={day} className="flex items-center gap-0.5 mb-0.5">
              <div className="w-9 text-[10px] font-medium text-muted-foreground text-right pr-1 shrink-0">{day}</div>
              {data[dayIdx].map((count, hourIdx) => {
                const intensity = getIntensity(count, max)
                return (
                  <div
                    key={hourIdx}
                    className="w-8 h-7 rounded-sm flex items-center justify-center text-[9px] font-medium transition-all hover:ring-2 hover:ring-primary hover:ring-offset-1 cursor-default"
                    style={{
                      background: count > 0 ? `rgba(99, 102, 241, ${0.15 + intensity * 0.7})` : "var(--muted)",
                      color: intensity > 0.5 ? "white" : "var(--muted-foreground)",
                    }}
                    title={`${day} ${HOURS[hourIdx]}: ${count} booking${count !== 1 ? "s" : ""}`}
                  >
                    {count > 0 ? count : ""}
                  </div>
                )
              })}
            </div>
          ))}
          {/* Legend */}
          <div className="flex items-center justify-end gap-1.5 mt-2">
            <span className="text-[9px] text-muted-foreground">Less</span>
            {[0.15, 0.35, 0.55, 0.75, 0.95].map((i) => (
              <span key={i} className="w-3 h-3 rounded-sm" style={{ background: `rgba(99, 102, 241, ${i})` }} />
            ))}
            <span className="text-[9px] text-muted-foreground">More</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
