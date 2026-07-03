"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/ui-utils/states"
import { ArrowUpDown, Mail, Search, Users } from "lucide-react"
import { EditCustomerButton } from "./edit-customer-button"
import { cn } from "@/lib/utils"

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

type SortKey = "name" | "email" | "bookings" | "created" | "next"
type SortState = { key: SortKey; direction: "asc" | "desc" }

const PAGE_SIZE = 12

function SortButton({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string
  sortKey: SortKey
  sort: SortState
  onSort: (key: SortKey) => void
}) {
  return (
    <button type="button" onClick={() => onSort(sortKey)} className="flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground">
      {label}
      <ArrowUpDown className={cn("h-3 w-3", sort.key === sortKey ? "opacity-100" : "opacity-35")} />
    </button>
  )
}

export function CustomersTable({ customers }: { customers: Customer[] }) {
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<SortState>({ key: "created", direction: "desc" })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    const rows = customers.filter((c) => {
      if (!q) return true
      return (
        c.firstName.toLowerCase().includes(q) ||
        c.lastName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone ?? "").includes(q)
      )
    })

    return rows.sort((a, b) => {
      const direction = sort.direction === "asc" ? 1 : -1
      const values: Record<SortKey, [string | number, string | number]> = {
        name: [`${a.firstName} ${a.lastName}`, `${b.firstName} ${b.lastName}`],
        email: [a.email, b.email],
        bookings: [a._count.appointments, b._count.appointments],
        created: [a.createdAt.getTime(), b.createdAt.getTime()],
        next: [a.appointments[0]?.startTime.getTime() ?? Number.MAX_SAFE_INTEGER, b.appointments[0]?.startTime.getTime() ?? Number.MAX_SAFE_INTEGER],
      }
      const [av, bv] = values[sort.key]
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * direction
      return String(av).localeCompare(String(bv)) * direction
    })
  }, [customers, search, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const allPageSelected = pageRows.length > 0 && pageRows.every((c) => selected.includes(c.id))
  const selectedCustomers = customers.filter((c) => selected.includes(c.id))
  const mailto = selectedCustomers.length > 0 ? `mailto:?bcc=${selectedCustomers.map((c) => c.email).join(",")}` : "#"

  function setSortKey(key: SortKey) {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }))
  }

  function toggleSelected(id: string, checked: boolean) {
    setSelected((current) => checked ? Array.from(new Set([...current, id])) : current.filter((x) => x !== id))
  }

  function togglePage(checked: boolean) {
    const pageIds = pageRows.map((c) => c.id)
    setSelected((current) => checked ? Array.from(new Set([...current, ...pageIds])) : current.filter((id) => !pageIds.includes(id)))
  }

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
      <div className="surface-panel p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name, email, or phone"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9"
            />
          </div>
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-2 py-1.5 text-sm">
              <span className="text-muted-foreground">{selected.length} selected</span>
              <Button size="sm" variant="outline" asChild>
                <a href={mailto}><Mail className="h-3.5 w-3.5" />Email</a>
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
            </div>
          )}
        </div>
      </div>

      <div className="data-surface">
        <Table>
          <TableHeader className="sticky-table-header">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={allPageSelected} onCheckedChange={(checked) => togglePage(Boolean(checked))} aria-label="Select customers on this page" />
              </TableHead>
              <TableHead className="min-w-60 resize-x overflow-hidden"><SortButton label="Customer" sortKey="name" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-56 resize-x overflow-hidden"><SortButton label="Email" sortKey="email" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-32 resize-x overflow-hidden"><SortButton label="Bookings" sortKey="bookings" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-44 resize-x overflow-hidden"><SortButton label="Next visit" sortKey="next" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-36 resize-x overflow-hidden"><SortButton label="Created" sortKey="created" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="w-14" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((c) => {
              const initials = `${c.firstName[0] ?? ""}${c.lastName[0] ?? ""}`.toUpperCase()
              return (
                <TableRow key={c.id} data-state={selected.includes(c.id) ? "selected" : undefined}>
                  <TableCell>
                    <Checkbox checked={selected.includes(c.id)} onCheckedChange={(checked) => toggleSelected(c.id, Boolean(checked))} aria-label={`Select ${c.firstName} ${c.lastName}`} />
                  </TableCell>
                  <TableCell>
                    <Link href={`/customers/${c.id}`} className="group flex items-center gap-3">
                      <Avatar className="h-9 w-9 border">
                        <AvatarFallback className="text-xs">{initials}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate font-medium group-hover:text-primary group-hover:underline">{c.firstName} {c.lastName}</div>
                        <div className="truncate text-xs text-muted-foreground">{c.phone ?? "No phone"}</div>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell>
                    <div className="truncate">{c.email}</div>
                    {c.marketingOptIn && <Badge variant="secondary" className="mt-1 bg-accent text-accent-foreground">Marketing</Badge>}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{c._count.appointments} booking{c._count.appointments !== 1 ? "s" : ""}</Badge>
                  </TableCell>
                  <TableCell>
                    {c.appointments[0] ? (
                      <div>
                        <div className="font-medium">{c.appointments[0].service.name}</div>
                        <div className="text-xs text-muted-foreground">{format(c.appointments[0].startTime, "MMM d, h:mm a")}</div>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">None scheduled</span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{format(c.createdAt, "MMM d, yyyy")}</TableCell>
                  <TableCell>
                    <EditCustomerButton customer={c} />
                  </TableCell>
                </TableRow>
              )
            })}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center text-sm text-muted-foreground">
                  No customers match your search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        <div className="flex flex-col gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>{filtered.length} result{filtered.length === 1 ? "" : "s"}</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
            <span className="tabular-nums">Page {page} of {pageCount}</span>
            <Button variant="outline" size="sm" disabled={page === pageCount} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>Next</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
