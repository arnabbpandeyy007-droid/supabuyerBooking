"use client"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Crown } from "lucide-react"

type Customer = {
  id: string
  name: string
  email: string
  spend: number
  visits: number
}

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount) } catch { return `$${amount.toFixed(0)}` }
}

export function TopCustomersList({ customers, currency }: { customers: Customer[]; currency: string }) {
  const maxSpend = customers.length > 0 ? customers[0].spend : 1

  return (
    <Card className="shadow-premium">
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-1.5">
          <Crown className="w-4 h-4 text-amber-500" />
          Top Customers
        </CardTitle>
        <p className="text-xs text-muted-foreground">By total spend this period</p>
      </CardHeader>
      <CardContent className="p-0">
        {customers.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground py-8">No customer data for this period.</p>
        ) : (
          <div className="divide-y">
            {customers.map((c, idx) => (
              <div key={c.id} className="flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors">
                <div className="w-6 text-center text-xs font-bold text-muted-foreground">
                  {idx + 1}
                </div>
                <Avatar className="w-8 h-8">
                  <AvatarFallback className="text-[10px]">
                    {c.name.split(" ").map(p => p[0]).slice(0, 2).join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{c.name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{c.email}</p>
                </div>
                {/* Spend bar */}
                <div className="w-20 hidden sm:block">
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full"
                      style={{ width: `${(c.spend / maxSpend) * 100}%` }}
                    />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-semibold text-sm tabular-nums">{formatCurrency(c.spend, currency)}</p>
                  <p className="text-[10px] text-muted-foreground">{c.visits} visit{c.visits !== 1 ? "s" : ""}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
