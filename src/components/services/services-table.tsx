"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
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
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/ui-utils/states"
import { ArrowUpDown, Clock, DollarSign, MoreHorizontal, Search, Scissors, Trash2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { cn } from "@/lib/utils"

type Service = {
  id: string
  name: string
  description: string | null
  durationMin: number
  price: number
  color: string
  isActive: boolean
  isOnline: boolean
  category: { name: string } | null
  staffServices: { staff: { id: string; name: string } }[]
}

type SortKey = "name" | "category" | "duration" | "price" | "staff" | "status"
type SortState = { key: SortKey; direction: "asc" | "desc" }

const PAGE_SIZE = 12

function formatCurrency(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)
  } catch {
    return `$${amount.toFixed(2)}`
  }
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
    <button type="button" onClick={() => onSort(sortKey)} className="flex items-center gap-1 rounded px-1 py-0.5 hover:text-foreground">
      {label}
      <ArrowUpDown className={cn("h-3 w-3", sort.key === sortKey ? "opacity-100" : "opacity-35")} />
    </button>
  )
}

export function ServicesTable({
  services,
  categories,
  currency,
}: {
  services: Service[]
  categories: { id: string; name: string }[]
  currency: string
}) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("all")
  const [status, setStatus] = useState("all")
  const [sort, setSort] = useState<SortState>({ key: "name", direction: "asc" })
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string[]>([])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    const rows = services.filter((s) => {
      const matchesSearch = !q || s.name.toLowerCase().includes(q) || (s.category?.name?.toLowerCase() ?? "").includes(q)
      const matchesCategory = category === "all" || s.category?.name === category
      const matchesStatus = status === "all" || (status === "active" ? s.isActive : !s.isActive)
      return matchesSearch && matchesCategory && matchesStatus
    })

    return rows.sort((a, b) => {
      const direction = sort.direction === "asc" ? 1 : -1
      const values: Record<SortKey, [string | number, string | number]> = {
        name: [a.name, b.name],
        category: [a.category?.name ?? "", b.category?.name ?? ""],
        duration: [a.durationMin, b.durationMin],
        price: [a.price, b.price],
        staff: [a.staffServices.length, b.staffServices.length],
        status: [a.isActive ? 1 : 0, b.isActive ? 1 : 0],
      }
      const [av, bv] = values[sort.key]
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * direction
      return String(av).localeCompare(String(bv)) * direction
    })
  }, [category, search, services, sort, status])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const allPageSelected = pageRows.length > 0 && pageRows.every((s) => selected.includes(s.id))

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
    const pageIds = pageRows.map((s) => s.id)
    setSelected((current) => checked ? Array.from(new Set([...current, ...pageIds])) : current.filter((id) => !pageIds.includes(id)))
  }

  async function toggleActive(id: string, value: boolean) {
    const res = await fetch(`/api/services/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: value }),
    })
    if (res.ok) {
      toast.success(`Service ${value ? "activated" : "deactivated"}`)
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  async function bulkActive(value: boolean) {
    await Promise.all(selected.map((id) => toggleActive(id, value)))
    setSelected([])
  }

  async function deleteService(id: string) {
    const res = await fetch(`/api/services/${id}`, { method: "DELETE" })
    if (res.ok) {
      toast.success("Service deleted")
      router.refresh()
    } else {
      toast.error("Failed to delete")
    }
  }

  if (services.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No services yet"
            description="Create your first service to start accepting bookings."
            icon={<Scissors className="w-5 h-5" />}
            action={<Button asChild><Link href="/services/new">New service</Link></Button>}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="surface-panel p-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative flex-1 xl:max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search services or categories"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:flex">
            <Select value={category} onValueChange={(value) => { setCategory(value); setPage(1) }}>
              <SelectTrigger className="w-full xl:w-48"><SelectValue placeholder="Category" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((c) => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1) }}>
              <SelectTrigger className="w-full xl:w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {selected.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/50 px-2 py-1.5 text-sm">
              <span className="text-muted-foreground">{selected.length} selected</span>
              <Button size="sm" variant="outline" onClick={() => bulkActive(true)}>Activate</Button>
              <Button size="sm" variant="outline" onClick={() => bulkActive(false)}>Deactivate</Button>
            </div>
          )}
        </div>
      </div>

      <div className="data-surface">
        <Table>
          <TableHeader className="sticky-table-header">
            <TableRow>
              <TableHead className="w-10">
                <Checkbox checked={allPageSelected} onCheckedChange={(checked) => togglePage(Boolean(checked))} aria-label="Select services on this page" />
              </TableHead>
              <TableHead className="min-w-72 resize-x overflow-hidden"><SortButton label="Service" sortKey="name" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-36 resize-x overflow-hidden"><SortButton label="Category" sortKey="category" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-32 resize-x overflow-hidden"><SortButton label="Duration" sortKey="duration" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-28 resize-x overflow-hidden"><SortButton label="Price" sortKey="price" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-28 resize-x overflow-hidden"><SortButton label="Staff" sortKey="staff" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="min-w-36 resize-x overflow-hidden"><SortButton label="Status" sortKey="status" sort={sort} onSort={setSortKey} /></TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((s) => (
              <TableRow key={s.id} data-state={selected.includes(s.id) ? "selected" : undefined}>
                <TableCell>
                  <Checkbox checked={selected.includes(s.id)} onCheckedChange={(checked) => toggleSelected(s.id, Boolean(checked))} aria-label={`Select ${s.name}`} />
                </TableCell>
                <TableCell>
                  <div className="flex items-start gap-3">
                    <span className="mt-1 h-8 w-1.5 rounded-full" style={{ background: s.color }} />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{s.name}</div>
                      {s.description && <div className="line-clamp-1 text-xs text-muted-foreground">{s.description}</div>}
                      <div className="mt-1 flex flex-wrap gap-1">
                        {s.isOnline && <Badge variant="secondary" className="bg-accent text-accent-foreground">Online</Badge>}
                        {!s.isActive && <Badge variant="secondary">Inactive</Badge>}
                      </div>
                    </div>
                  </div>
                </TableCell>
                <TableCell>{s.category ? <Badge variant="outline">{s.category.name}</Badge> : <span className="text-muted-foreground">Uncategorized</span>}</TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-muted-foreground" />{s.durationMin}m</span>
                </TableCell>
                <TableCell className="font-medium tabular-nums">
                  <span className="inline-flex items-center gap-1"><DollarSign className="h-3.5 w-3.5 text-muted-foreground" />{formatCurrency(s.price, currency)}</span>
                </TableCell>
                <TableCell>{s.staffServices.length}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Switch checked={s.isActive} onCheckedChange={(v) => toggleActive(s.id, v)} />
                    <span className="text-sm text-muted-foreground">{s.isActive ? "Active" : "Inactive"}</span>
                  </div>
                </TableCell>
                <TableCell>
                  <AlertDialog>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Open actions">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => toggleActive(s.id, !s.isActive)}>
                          {s.isActive ? "Deactivate" : "Activate"}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <AlertDialogTrigger asChild>
                          <DropdownMenuItem variant="destructive" onSelect={(e) => e.preventDefault()}>
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </AlertDialogTrigger>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete "{s.name}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove the service from your booking page. Existing appointments are not affected.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteService(s.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </TableCell>
              </TableRow>
            ))}
            {pageRows.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-12 text-center text-sm text-muted-foreground">
                  No services match your filters.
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
