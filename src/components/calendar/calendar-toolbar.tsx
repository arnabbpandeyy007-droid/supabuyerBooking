"use client"

import { useState, useEffect } from "react"
import { useRouter, usePathname, useSearchParams } from "next/navigation"
import Link from "next/link"
import { format, parseISO } from "date-fns"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { NewAppointmentForm } from "@/components/appointments/new-appointment-form"
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Filter,
  Printer,
  Download,
  X,
  RotateCcw,
  Users,
  Eye,
} from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

type View = "day" | "week" | "month" | "agenda"

export function CalendarToolbar({
  currentView,
  currentDate,
  headerLabel,
  staff,
  services,
  filters,
  search,
  customers,
  organizationId,
  locations = [],
}: {
  currentView: View
  currentDate: Date
  headerLabel: string
  staff: { id: string; name: string; services: { serviceId: string }[] }[]
  services: { id: string; name: string; durationMin: number }[]
  filters: { staffId: string; serviceId: string; status: string; paymentStatus: string; locationId?: string }
  search: string
  customers: { id: string; firstName: string; lastName: string; email: string }[]
  organizationId: string
  locations?: { id: string; name: string }[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [showFilters, setShowFilters] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [dateInput, setDateInput] = useState(format(currentDate, "yyyy-MM-dd"))
  const [searchInput, setSearchInput] = useState(search)

  // Real-time synchronization polling (every 15 seconds)
  useEffect(() => {
    const interval = setInterval(() => {
      router.refresh()
    }, 15000)
    return () => clearInterval(interval)
  }, [router])

  // Build URL params preserving existing filters
  function buildUrl(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams()
    params.set("view", overrides.view ?? currentView)
    params.set("date", overrides.date ?? dateInput)
    const allFilters = { ...filters, ...overrides }
    if (allFilters.staffId) params.set("staffId", allFilters.staffId)
    if (allFilters.serviceId) params.set("serviceId", allFilters.serviceId)
    if (allFilters.status) params.set("status", allFilters.status)
    if (allFilters.paymentStatus) params.set("paymentStatus", allFilters.paymentStatus)
    if (allFilters.locationId) params.set("locationId", allFilters.locationId)
    const q = overrides.q !== undefined ? overrides.q : searchInput
    if (q) params.set("q", q)
    return `${pathname}?${params.toString()}`
  }

  function navigate(direction: "prev" | "next" | "today") {
    if (direction === "today") {
      const now = new Date()
      changeDate(now)
      return
    }
    const delta = direction === "next" ? 1 : -1
    const d = new Date(currentDate)
    if (currentView === "day") d.setDate(d.getDate() + delta)
    else if (currentView === "week") d.setDate(d.getDate() + delta * 7)
    else d.setMonth(d.getMonth() + delta)
    changeDate(d)
  }

  function changeDate(d: Date) {
    setDateInput(format(d, "yyyy-MM-dd"))
    router.push(buildUrl({ date: format(d, "yyyy-MM-dd") }))
  }

  function changeView(v: View) {
    router.push(buildUrl({ view: v }))
  }

  function handleDateInput(value: string) {
    setDateInput(value)
    const parsed = parseISO(value)
    if (!isNaN(parsed.getTime())) {
      router.push(buildUrl({ date: value }))
    }
  }

  function onFilterChange(key: string, value: string) {
    router.push(buildUrl({ [key]: value || undefined }))
  }

  function onResetFilters() {
    const params = new URLSearchParams()
    params.set("view", currentView)
    params.set("date", dateInput)
    if (searchInput) params.set("q", searchInput)
    router.push(`${pathname}?${params.toString()}`)
  }

  function onSearchChange(v: string) {
    setSearchInput(v)
    // Keep the URL as the source of truth for shared calendar links.
    router.push(buildUrl({ q: v || undefined }))
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length

  return (
    <div className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur-xl">
      {/* Row 1: Search + CTA + user */}
      <div className="flex items-center gap-3 border-b px-4 py-2.5">
        {/* Global search */}
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search appointments, customers, staff..."
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-9 border-transparent bg-muted/55 pl-9 focus-visible:border-ring"
          />
          {searchInput && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button size="sm" className="cursor-pointer shadow-premium">
                <Plus className="w-4 h-4 mr-1" />New Appointment
              </Button>
            </SheetTrigger>
            <SheetContent className="sm:max-w-md overflow-y-auto scrollbar-premium">
              <SheetHeader className="mb-4">
                <SheetTitle>New Appointment</SheetTitle>
              </SheetHeader>
              <NewAppointmentForm
                organizationId={organizationId}
                services={services}
                staff={staff}
                customers={customers}
                onSuccess={() => setSheetOpen(false)}
              />
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Row 2: Navigation + view switcher + actions */}
      <div className="flex items-center gap-2 overflow-x-auto px-4 py-2 scrollbar-premium">
        {/* Today + nav */}
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={() => navigate("today")} className="h-8">
            Today
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("prev")}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("next")}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        {/* Date label + picker */}
        <h2 className="ml-1 whitespace-nowrap text-base font-semibold">{headerLabel}</h2>
        <div className="relative ml-1">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <CalendarIcon className="w-4 h-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <div className="p-3">
                <Input
                  type="date"
                  value={dateInput}
                  onChange={(e) => handleDateInput(e.target.value)}
                  className="w-44"
                />
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {/* Quick Staff Filter selector */}
        <div className="w-36 shrink-0 ml-1">
          <Select value={filters.staffId || "all"} onValueChange={(v) => onFilterChange("staffId", v === "all" ? "" : v)}>
            <SelectTrigger className="h-8 text-xs bg-muted/40 border-border/60 hover:bg-muted/70 transition-colors">
              <SelectValue placeholder="Staff Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Staff</SelectItem>
              {staff.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {/* View switcher for time-range views */}
          <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
            {(["day", "week", "month"] as View[]).map((v) => (
              <button
                key={v}
                onClick={() => changeView(v)}
                className={cn(
                  "px-3 py-1 text-xs font-medium rounded-md transition-all capitalize",
                  currentView === v
                    ? "bg-background text-foreground shadow-premium"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {v}
              </button>
            ))}
          </div>

          {/* Staff view toggle */}
          <Button
            variant={currentView === "agenda" ? "default" : "outline"}
            size="sm"
            className="h-8 shrink-0"
            onClick={() => changeView("agenda")}
          >
            <Users className="w-3.5 h-3.5 mr-1" />
            Staff View
          </Button>

          {/* Availability overlay shading toggle */}
          <Button
            variant={searchParams.get("showAvailability") === "true" ? "default" : "outline"}
            size="sm"
            className="h-8 shrink-0"
            onClick={() => {
              const p = new URLSearchParams(searchParams.toString())
              if (searchParams.get("showAvailability") === "true") {
                p.delete("showAvailability")
              } else {
                p.set("showAvailability", "true")
              }
              router.push(`${pathname}?${p.toString()}`)
            }}
          >
            <Eye className="h-3.5 w-3.5" />
            {searchParams.get("showAvailability") === "true" ? "Shading On" : "Shading Off"}
          </Button>

          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetFilters}
              className="h-8 text-xs text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 shrink-0"
            >
              <RotateCcw className="w-3 h-3 mr-1" />Clear Filters
            </Button>
          )}

          {/* Filters */}
          <Popover open={showFilters} onOpenChange={setShowFilters}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 relative">
                <Filter className="w-3.5 h-3.5 mr-1" />Filters
                {activeFilterCount > 0 && (
                  <span className="ml-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-bold">
                    {activeFilterCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-72" align="end">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Filters</h3>
                  {activeFilterCount > 0 && (
                    <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={onResetFilters}>
                      <RotateCcw className="w-3 h-3 mr-1" />Reset
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Staff</label>
                  <Select value={filters.staffId || "all"} onValueChange={(v) => onFilterChange("staffId", v === "all" ? "" : v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="All staff" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All staff</SelectItem>
                      {staff.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Service</label>
                  <Select value={filters.serviceId || "all"} onValueChange={(v) => onFilterChange("serviceId", v === "all" ? "" : v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="All services" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All services</SelectItem>
                      {services.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Status</label>
                  <Select value={filters.status || "all"} onValueChange={(v) => onFilterChange("status", v === "all" ? "" : v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="All statuses" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="confirmed">Confirmed</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                      <SelectItem value="no_show">No Show</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Payment</label>
                  <Select value={filters.paymentStatus || "all"} onValueChange={(v) => onFilterChange("paymentStatus", v === "all" ? "" : v)}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="All payments" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All payments</SelectItem>
                      <SelectItem value="paid">Paid</SelectItem>
                      <SelectItem value="partial">Partial</SelectItem>
                      <SelectItem value="pay_later">Pay Later</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {locations.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground">Location</label>
                    <Select value={filters.locationId || "all"} onValueChange={(v) => onFilterChange("locationId", v === "all" ? "" : v)}>
                      <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="All locations" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All locations</SelectItem>
                        {locations.map((l) => (
                          <SelectItem key={l.id} value={l.id}>
                            {l.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {/* Print */}
          <Button variant="outline" size="sm" className="hidden h-8 sm:inline-flex" asChild>
            <Link href={`/schedule-print?date=${format(currentDate, "yyyy-MM-dd")}`} target="_blank">
              <Printer className="w-3.5 h-3.5 mr-1" />Print
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
