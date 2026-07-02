"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { EmptyState } from "@/components/ui-utils/states"
import { Search, Users, Pencil } from "lucide-react"
import { EditCustomerDialog } from "./edit-customer-dialog"

function EditCustomerButton({ customer }: { customer: Customer }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setOpen(true)}>
        <Pencil className="w-3.5 h-3.5" />
      </Button>
      <EditCustomerDialog customer={customer} open={open} onOpenChange={setOpen} />
    </>
  )
}

type Customer = {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string | null
  notes: string | null
  marketingOptIn: boolean
  createdAt: Date
  _count: { appointments: number }
  appointments: { startTime: Date; service: { name: string } }[]
}

export function CustomersTable({ customers }: { customers: Customer[] }) {
  const [search, setSearch] = useState("")
  const filtered = customers.filter((c) => {
    const q = search.toLowerCase()
    return (
      c.firstName.toLowerCase().includes(q) ||
      c.lastName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.phone ?? "").includes(q)
    )
  })

  if (customers.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No customers yet"
            description="Customers will be added automatically when they book online. You can also add them manually."
            icon={<Users className="w-5 h-5" />}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search by name, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>
      <Card>
        <CardContent className="p-0">
          <div className="divide-y">
            {filtered.map((c) => (
              <div key={c.id} className="flex items-center gap-3 p-4">
                <Avatar className="w-9 h-9">
                  <AvatarFallback className="text-xs">
                    {c.firstName[0]}{c.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{c.firstName} {c.lastName}</p>
                  <p className="text-xs text-muted-foreground truncate">{c.email}{c.phone ? ` · ${c.phone}` : ""}</p>
                </div>
                <div className="text-right flex items-center gap-2">
                  <div>
                    <Badge variant="secondary" className="text-[10px]">{c._count.appointments} booking{c._count.appointments !== 1 ? "s" : ""}</Badge>
                    {c.appointments[0] && (
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Next: {c.appointments[0].service.name}
                      </p>
                    )}
                  </div>
                  <EditCustomerButton customer={c} />
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No customers match your search.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
