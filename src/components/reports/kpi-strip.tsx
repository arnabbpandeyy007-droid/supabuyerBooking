"use client"

import { Card, CardContent } from "@/components/ui/card"
import { ArrowUp, ArrowDown, Minus } from "lucide-react"
import { cn } from "@/lib/utils"

type Kpi = {
  label: string
  value: number
  format: "currency" | "number" | "percent"
  change: number | null
  invertColor?: boolean // for metrics where up = bad (cancellation, no-show)
}

function formatValue(value: number, format: string, currency: string) {
  if (format === "currency") {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(value)
  }
  if (format === "percent") return `${value.toFixed(1)}%`
  return String(value)
}

export function KpiStrip({ kpis, currency }: { kpis: Kpi[]; currency: string }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {kpis.map((kpi) => {
        const change = kpi.change
        const isPositive = change !== null && change > 0
        const isNegative = change !== null && change < 0
        const goodColor = kpi.invertColor ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"
        const badColor = kpi.invertColor ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
        return (
          <Card key={kpi.label} className="shadow-premium">
            <CardContent className="p-3">
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide truncate">{kpi.label}</p>
              <p className="text-lg font-bold mt-1">{formatValue(kpi.value, kpi.format, currency)}</p>
              {change !== null && (
                <div className={cn("flex items-center gap-0.5 text-[11px] font-medium mt-0.5",
                  change === 0 ? "text-muted-foreground" : (isPositive ? goodColor : badColor)
                )}>
                  {change === 0 ? <Minus className="w-2.5 h-2.5" /> : isPositive ? <ArrowUp className="w-2.5 h-2.5" /> : <ArrowDown className="w-2.5 h-2.5" />}
                  {Math.abs(change).toFixed(0)}%
                  <span className="text-muted-foreground font-normal ml-0.5">vs prev</span>
                </div>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
