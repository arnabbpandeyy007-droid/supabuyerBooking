"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react"
import { cn } from "@/lib/utils"

type Service = {
  name: string
  bookings: number
  revenue: number
  avgDuration: number
  cancellationRate: number
}

type SortKey = "name" | "bookings" | "revenue" | "avgDuration" | "cancellationRate"

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount) } catch { return `$${amount.toFixed(0)}` }
}

function SortIcon({ k, sortKey, sortDir }: { k: SortKey; sortKey: SortKey; sortDir: "asc" | "desc" }) {
  if (k !== sortKey) return <ArrowUpDown className="w-3 h-3 inline opacity-30" />
  return sortDir === "asc" ? <ArrowUp className="w-3 h-3 inline" /> : <ArrowDown className="w-3 h-3 inline" />
}

export function ServicePerformanceTable({ services, currency }: { services: Service[]; currency: string }) {
  const [sortKey, setSortKey] = useState<SortKey>("revenue")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")

  function sort(key: SortKey) {
    if (key === sortKey) {
      setSortDir(sortDir === "asc" ? "desc" : "asc")
    } else {
      setSortKey(key)
      setSortDir("desc")
    }
  }

  const sorted = [...services].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1
    if (sortKey === "name") return a.name.localeCompare(b.name) * dir
    return (a[sortKey] - b[sortKey]) * dir
  })

  return (
    <Card className="shadow-premium">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Service Performance</CardTitle>
        <p className="text-xs text-muted-foreground">Click column headers to sort</p>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="text-left py-2 px-3 font-medium cursor-pointer hover:text-foreground" onClick={() => sort("name")}>
                  Service <SortIcon k="name" sortKey={sortKey} sortDir={sortDir} />
                </th>
                <th className="text-right py-2 px-3 font-medium cursor-pointer hover:text-foreground" onClick={() => sort("bookings")}>
                  Bookings <SortIcon k="bookings" sortKey={sortKey} sortDir={sortDir} />
                </th>
                <th className="text-right py-2 px-3 font-medium cursor-pointer hover:text-foreground" onClick={() => sort("revenue")}>
                  Revenue <SortIcon k="revenue" sortKey={sortKey} sortDir={sortDir} />
                </th>
                <th className="text-right py-2 px-3 font-medium cursor-pointer hover:text-foreground" onClick={() => sort("avgDuration")}>
                  Avg Duration <SortIcon k="avgDuration" sortKey={sortKey} sortDir={sortDir} />
                </th>
                <th className="text-right py-2 px-3 font-medium cursor-pointer hover:text-foreground" onClick={() => sort("cancellationRate")}>
                  Cancel % <SortIcon k="cancellationRate" sortKey={sortKey} sortDir={sortDir} />
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={s.name} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="py-2 px-3 font-medium">{s.name}</td>
                  <td className="py-2 px-3 text-right tabular-nums">{s.bookings}</td>
                  <td className="py-2 px-3 text-right tabular-nums font-medium">{formatCurrency(s.revenue, currency)}</td>
                  <td className="py-2 px-3 text-right tabular-nums text-muted-foreground">{s.avgDuration}m</td>
                  <td className="py-2 px-3 text-right">
                    <span className={cn(
                      "text-xs font-medium",
                      s.cancellationRate > 15 ? "text-red-600 dark:text-red-400" :
                      s.cancellationRate > 5 ? "text-amber-600 dark:text-amber-400" :
                      "text-emerald-600 dark:text-emerald-400"
                    )}>
                      {s.cancellationRate.toFixed(0)}%
                    </span>
                  </td>
                </tr>
              ))}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-muted-foreground">No service data for this period.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
