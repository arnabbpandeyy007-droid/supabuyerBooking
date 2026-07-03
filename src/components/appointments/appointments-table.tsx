"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/ui-utils/states"
import { ArrowUpDown, Calendar, CheckCircle2, Filter, MoreHorizontal, Search, XCircle } from "lucide-react"
import { format, isPast, isToday, isTomorrow } from "date-fns"
import { toast } from "sonner"
import { cn } from "@/lib/utils"

type Appt = {
  id: string
  startTime: Date
  endTime: Date
  status: string
  source: string
  price: number
  notes: string | null
  service: { id: string; name: string; color: string; durationMin: number }
  staff: { id: string; name: string } | null
  customer: { id: string; firstName: string; lastName: string; email: string }
}

type SortKey = "date" | "service" | "customer" | "staff" | "status" | "price"
type SortState = { key: SortKey; direction: "asc" | "desc" }

const PAGE_SIZE = 12

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)
  } catch {
    return `$${amount.toFixed(2)}`
  }
}

function formatDayLabel(d: Date) {
  if (isToday(d)) return "Today"
  if (isTomorrow(d)) return "Tomorrow"
  if (isPast(d)) return format(d, "MMM d, yyyy")
  return format(d, "EEE, MMM d")
}

function statusClass(status: string) {
  return `status-${status.replace("_", "-")}`
}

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
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className="flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-foreground"
    >
      {label}
      <ArrowUpDown className={cn("h-3 w-3", sort.key === sortKey ? "opacity-100" : "opacity-35")} />
    </button>
  )
}

export function AppointmentsTable({
  appointments,
  currentStatus,
  currency,
}: {
  appointments: Appt[]
  currentStatus?: string
  currency: string
}) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<SortState>({ key: "date", direction: "desc" })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    const rows = appointments.filter((a) => {
      if (!q) return true
      return (
        a.service.name.toLowerCase().includes(q) ||
        a.customer.firstName.toLowerCase().includes(q) ||
        a.customer.lastName.toLowerCase().includes(q) ||
        a.customer.email.toLowerCase().includes(q) ||
        (a.staff?.name ?? "").toLowerCase().includes(q)
      )
    })

    return rows.sort((a, b) => {
      const direction = sort.direction === "asc" ? 1 : -1
      const values: Record<SortKey, [string | number, string | number]> = {
        date: [a.startTime.getTime(), b.startTime.getTime()],
        service: [a.service.name, b.service.name],
        customer: [`${a.customer.firstName} ${a.customer.lastName}`, `${b.customer.firstName} ${b.customer.lastName}`],
        staff: [a.staff?.name ?? "", b.staff?.name ?? ""],
        status: [a.status, b.status],
        price: [a.price, b.price],
      }
      const [av, bv] = values[sort.key]
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * direction
      return String(av).localeCompare(String(bv)) * direction
    })
  }, [appointments, search, sort])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const allPageSelected = pageRows.length > 0 && pageRows.every((a) => selected.includes(a.id))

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
    const pageIds = pageRows.map((a) => a.id)
    setSelected((current) => checked ? Array.from(new Set([...current, ...pageIds])) : current.filter((id) => !pageIds.includes(id)))
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })
    if (res.ok) {
      toast.success(`Marked as ${status.replace("_", " ")}`)
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  async function bulkStatus(status: string) {
    await Promise.all(selected.map((id) => updateStatus(id, status)))
    setSelected([])
  }

  if (appointments.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No appointments"
            description="Appointments will appear here once customers start booking or you create them manually."
            icon={<Calendar className="w-5 h-5" />}
            action={<Button asChild><Link href="/appointments/new">New appointment</Link></Button>}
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
              placeholder="Search appointments, customers, or staff"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9"
            />
          </div>
          <Select value={currentStatus ?? "all"} onValueChange={(v) => router.push(v === "all" ? "/appointments" : `/appointments?status=${v}`)}>
            <SelectTrigger className="w-full lg:w-48">
              <Filter className="h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="confirmed">Confirmed</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
              <SelectItem value="no_show">No-show</SelectItem>
            </SelectContent>
          </Select>
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-2 py-1.5 text-sm">
              <span className="text-muted-foreground">{selected.length} selected</span>
              <Button size="sm" variant="outline" onClick={() => bulkStatus("confirmed")}>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Confirm
              </Button>
              <Button size="sm" variant="outline" onClick={() => bulkStatus("cancelled")}>
                <XCircle className="h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="data-surface">
        <Table>
          <TableHeader className="sticky-table-header">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={allPageSelected} onCheckedChange={(checked) => togglePage(Boolean(checked))} aria-label="Select appointments on this page" />
              </TableHead>
              <TableHead className="min-w-44 resize-x overflow-hidden"><SortButton label="Date" sortKey="date" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-56 resize-x overflow-hidden"><SortButton label="Service" sortKey="service" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-52 resize-x overflow-hidden"><SortButton label="Customer" sortKey="customer" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-36 resize-x overflow-hidden"><SortButton label="Staff" sortKey="staff" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-32 resize-x overflow-hidden"><SortButton label="Status" sortKey="status" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-28 text-right"><SortButton label="Price" sortKey="price" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((a) => (
              <TableRow key={a.id} data-state={selected.includes(a.id) ? "selected" : undefined}>
                <TableCell>
                  <Checkbox checked={selected.includes(a.id)} onCheckedChange={(checked) => toggleSelected(a.id, Boolean(checked))} aria-label={`Select ${a.service.name}`} />
                </TableCell>
                <TableCell>
                  <div className="font-medium">{formatDayLabel(a.startTime)}</div>
                  <div className="text-xs text-muted-foreground">{format(a.startTime, "h:mm a")} - {format(a.endTime, "h:mm a")}</div>
                </TableCell>
                <TableCell>
                  <Link href={`/appointments/${a.id}`} className="group flex items-center gap-2 font-medium hover:text-primary">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: a.service.color }} />
                    <span className="truncate group-hover:underline">{a.service.name}</span>
                  </Link>
                  <div className="text-xs text-muted-foreground">{a.source.replace("_", " ")}</div>
                </TableCell>
                <TableCell>
                  <div className="font-medium">{a.customer.firstName} {a.customer.lastName}</div>
                  <div className="truncate text-xs text-muted-foreground">{a.customer.email}</div>
                </TableCell>
                <TableCell>{a.staff?.name ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                <TableCell>
                  <Badge variant="secondary" className={cn("capitalize", statusClass(a.status))}>
                    {a.status.replace("_", " ")}
                  </Badge>
                </TableCell>
                <TableCell className="text-right font-medium tabular-nums">{formatCurrency(a.price, currency)}</TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" aria-label="Open actions">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuLabel>Actions</DropdownMenuLabel>
                      <DropdownMenuItem asChild>
                        <Link href={`/appointments/${a.id}`}>Open details</Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {a.status === "pending" && <DropdownMenuItem onClick={() => updateStatus(a.id, "confirmed")}>Confirm</DropdownMenuItem>}
                      {a.status === "confirmed" && <DropdownMenuItem onClick={() => updateStatus(a.id, "completed")}>Complete</DropdownMenuItem>}
                      {(a.status === "confirmed" || a.status === "pending") && (
                        <>
                          <DropdownMenuItem onClick={() => updateStatus(a.id, "no_show")}>Mark no-show</DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" onClick={() => updateStatus(a.id, "cancelled")}>Cancel</DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                  No appointments match your search.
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
