"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Sparkles, TrendingUp, AlertCircle, CheckCircle2 } from "lucide-react"

export function AiInsights({
  revenue,
  bookings,
  cancellationRate,
  newCustomers,
  prevRevenue,
}: {
  revenue: number
  bookings: number
  cancellationRate: number
  newCustomers: number
  prevRevenue: number
}) {
  const revChange = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : 0
  const isRevUp = revChange >= 0

  const insights = [
    {
      icon: TrendingUp,
      color: isRevUp ? "text-emerald-500" : "text-amber-500",
      text: isRevUp
        ? `Revenue is up ${revChange.toFixed(0)}% compared to the previous period, showing solid growth in service bookings.`
        : `Revenue dipped by ${Math.abs(revChange).toFixed(0)}% compared to the previous period. Monitor staff utilization.`,
    },
    {
      icon: cancellationRate > 15 ? AlertCircle : CheckCircle2,
      color: cancellationRate > 15 ? "text-red-500" : "text-emerald-500",
      text: cancellationRate > 15
        ? `Cancellation rate is high (${cancellationRate.toFixed(1)}%). Consider introducing booking deposits to reduce no-shows.`
        : `Healthy cancellation rate of ${cancellationRate.toFixed(1)}%. Schedule distribution looks efficient.`,
    },
    {
      icon: Sparkles,
      color: "text-indigo-500",
      text: `Acquired ${newCustomers} new customer bookings this period, contributing to direct booking growth.`,
    },
  ]

  return (
    <Card className="border border-indigo-100 bg-gradient-to-br from-indigo-50/50 via-background to-background dark:from-indigo-950/20 shadow-premium">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold flex items-center gap-1.5 text-indigo-900 dark:text-indigo-200">
          <Sparkles className="w-4 h-4 text-indigo-500 fill-indigo-500" />
          AI Performance Insights
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {insights.map((ins, i) => {
          const Icon = ins.icon
          return (
            <div key={i} className="flex gap-2.5 items-start text-xs text-muted-foreground leading-relaxed">
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${ins.color}`} />
              <p>{ins.text}</p>
            </div>
          )
        })}
      </CardContent>
    </Card>
  )
}
