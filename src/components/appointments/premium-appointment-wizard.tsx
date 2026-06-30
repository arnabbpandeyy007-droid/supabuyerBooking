"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { useQuery, useMutation } from "@tanstack/react-query"
import { format, addDays, startOfDay, parseISO } from "date-fns"
import {
  Calendar,
  Clock,
  User,
  UserPlus,
  Scissors,
  Check,
  ChevronRight,
  ChevronLeft,
  Loader2,
  Save,
  RotateCcw,
  X,
  Printer,
  Eye,
  Mail,
  Phone,
  MessageCircle,
  Sparkles,
  DollarSign,
  Tag,
  Receipt,
  Bell,
  StickyNote,
  Lock,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { SearchableCombobox } from "@/components/ui-utils/searchable-combobox"
import { cn } from "@/lib/utils"

// ---------- Types ----------
type Service = { id: string; name: string; description: string | null; durationMin: number; price: number; color: string; categoryName?: string }
type Staff = { id: string; name: string; bio: string | null; color: string; serviceIds: string[] }
type Customer = { id: string; firstName: string; lastName: string; email: string; phone: string | null }
type Slot = { startTime: string; endTime: string }

// ---------- Draft type (for localStorage auto-save) ----------
type Draft = {
  serviceId: string
  staffId: string
  customerId: string
  date: string
  time: string
  discount: string
  tax: string
  paymentStatus: "paid" | "partial" | "pay_later"
  status: "confirmed" | "pending" | "completed" | "cancelled" | "no_show"
  notes: string
  internalNotes: string
  reminderSms: boolean
  reminderEmail: boolean
  reminderWhatsapp: boolean
}

const DRAFT_KEY = "supabuyer:new-appointment-draft"
const EMPTY_DRAFT: Draft = {
  serviceId: "", staffId: "", customerId: "",
  date: format(new Date(), "yyyy-MM-dd"), time: "",
  discount: "0", tax: "0",
  paymentStatus: "pay_later", status: "confirmed",
  notes: "", internalNotes: "",
  reminderSms: false, reminderEmail: true, reminderWhatsapp: false,
}

const STEPS = [
  { id: 0, label: "Service", icon: Scissors },
  { id: 1, label: "Staff", icon: User },
  { id: 2, label: "Date & Time", icon: Calendar },
  { id: 3, label: "Customer", icon: User },
  { id: 4, label: "Summary", icon: Receipt },
] as const

// ---------- Main component ----------
export function PremiumAppointmentWizard({
  organizationId,
  services,
  staff,
  customers: initialCustomers,
}: {
  organizationId: string
  services: Service[]
  staff: Staff[]
  customers: Customer[]
}) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  // Lazy init: read draft from localStorage on first render (no effect needed)
  const [draft, setDraft] = useState<Draft>(() => {
    if (typeof window === "undefined") return EMPTY_DRAFT
    const saved = localStorage.getItem(DRAFT_KEY)
    if (saved) {
      try {
        return { ...EMPTY_DRAFT, ...JSON.parse(saved) as Draft }
      } catch {}
    }
    return EMPTY_DRAFT
  })
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers)
  const [showAddCustomer, setShowAddCustomer] = useState(false)
  const [createdAppointmentId, setCreatedAppointmentId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  // Show a toast once on mount if a draft was restored (reads, doesn't setState)
  useEffect(() => {
    if (typeof window !== "undefined" && localStorage.getItem(DRAFT_KEY)) {
      toast.info("Draft restored", { description: "Your previous form data was restored." })
    }
  }, [])

  // ---------- Auto-save draft to localStorage ----------
  useEffect(() => {
    // Only save if there's meaningful data
    const hasData = draft.serviceId || draft.staffId || draft.customerId || draft.notes
    if (hasData) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
    }
  }, [draft])

  function clearDraft() {
    localStorage.removeItem(DRAFT_KEY)
    setDraft(EMPTY_DRAFT)
    setStep(0)
    toast.success("Draft cleared")
  }

  // ---------- Derived data ----------
  const selectedService = services.find((s) => s.id === draft.serviceId)
  const selectedStaff = staff.find((s) => s.id === draft.staffId)
  const selectedCustomer = customers.find((c) => c.id === draft.customerId)

  const eligibleStaff = useMemo(() => {
    if (!draft.serviceId) return staff
    return staff.filter((s) => s.serviceIds.includes(draft.serviceId))
  }, [staff, draft.serviceId])

  // ---------- Availability query (step 2) ----------
  const slotsQuery = useQuery({
    queryKey: ["staff-slots", organizationId, draft.serviceId, draft.staffId, draft.date],
    enabled: step === 2 && !!draft.serviceId && !!draft.staffId,
    queryFn: async () => {
      const res = await fetch("/api/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId,
          serviceId: draft.serviceId,
          staffId: draft.staffId,
          date: new Date(draft.date).toISOString(),
        }),
      })
      if (!res.ok) return []
      const data = await res.json()
      return data.slots as Slot[]
    },
  })

  // ---------- Pricing calculation ----------
  const pricing = useMemo(() => {
    const base = selectedService?.price ?? 0
    const discount = parseFloat(draft.discount) || 0
    const tax = parseFloat(draft.tax) || 0
    const subtotal = Math.max(0, base - discount)
    const total = subtotal + tax
    return { base, discount, tax, subtotal, total }
  }, [selectedService, draft.discount, draft.tax])

  // ---------- Create appointment mutation ----------
  const createMutation = useMutation({
    mutationFn: async () => {
      const start = new Date(`${draft.date}T${draft.time}:00`)
      const reminderChannels: string[] = []
      if (draft.reminderSms) reminderChannels.push("sms")
      if (draft.reminderEmail) reminderChannels.push("email")
      if (draft.reminderWhatsapp) reminderChannels.push("whatsapp")

      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: draft.serviceId,
          staffId: draft.staffId,
          customerId: draft.customerId,
          startTime: start.toISOString(),
          status: draft.status,
          source: "staff_created",
          notes: draft.notes || undefined,
          internalNotes: draft.internalNotes || undefined,
          discount: pricing.discount,
          tax: pricing.tax,
          paymentStatus: draft.paymentStatus,
          reminderChannels,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Failed to create appointment")
      }
      return res.json()
    },
    onSuccess: (data) => {
      setCreatedAppointmentId(data.id)
      localStorage.removeItem(DRAFT_KEY)
      toast.success("Appointment created!")
      setSubmitError(null)
    },
    onError: (err: Error) => {
      setSubmitError(err.message)
      toast.error(err.message)
    },
  })

  // ---------- Navigation ----------
  function next() {
    if (step === 0 && !draft.serviceId) return toast.error("Please select a service")
    if (step === 1 && !draft.staffId) return toast.error("Please select a staff member")
    if (step === 2 && !draft.time) return toast.error("Please select a time slot")
    if (step === 3 && !draft.customerId) return toast.error("Please select or add a customer")
    setStep((s) => Math.min(s + 1, 4))
  }
  function back() { setStep((s) => Math.max(s - 1, 0)) }

  function update(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }))
  }

  // ---------- Add customer handler ----------
  function onCustomerAdded(c: Customer) {
    setCustomers((prev) => [...prev, c])
    update({ customerId: c.id })
    setShowAddCustomer(false)
    toast.success(`Added ${c.firstName} ${c.lastName}`)
  }

  // ---------- Confirmation screen ----------
  if (createdAppointmentId) {
    return <ConfirmationScreen appointmentId={createdAppointmentId} draft={draft} service={selectedService} staff={selectedStaff} customer={selectedCustomer} pricing={pricing} onNew={() => { setCreatedAppointmentId(null); setDraft(EMPTY_DRAFT); setStep(0) }} />
  }

  return (
    <div className="max-w-5xl mx-auto">
      {/* Stepper */}
      <div className="flex items-center justify-between mb-8 overflow-x-auto pb-2">
        {STEPS.map((s, i) => {
          const Icon = s.icon
          const active = step === i
          const done = step > i
          return (
            <div key={s.id} className="flex items-center flex-1 min-w-[100px]">
              <div className={cn("flex items-center gap-2", i < STEPS.length - 1 && "flex-1")}>
                <div className={cn(
                  "w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all border-2",
                  done ? "bg-primary text-primary-foreground border-primary" :
                  active ? "border-primary text-primary" : "border-muted-foreground/30 text-muted-foreground",
                )}>
                  {done ? <Check className="w-4 h-4" /> : <Icon className="w-4 h-4" />}
                </div>
                <span className={cn("text-xs font-medium hidden sm:inline", active ? "text-foreground" : "text-muted-foreground")}>{s.label}</span>
              </div>
              {i < STEPS.length - 1 && <div className={cn("h-0.5 flex-1 mx-2 transition-colors", done ? "bg-primary" : "bg-border")} />}
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main step content */}
        <div className="lg:col-span-2">
          <Card className="min-h-[400px]">
            <CardContent className="p-6">
              {/* Step 0 — Service */}
              {step === 0 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-semibold">Choose a service</h2>
                    <p className="text-sm text-muted-foreground mt-1">Search by name or browse by category</p>
                  </div>
                  <SearchableCombobox
                    options={services.map((s) => ({
                      value: s.id,
                      label: s.name,
                      description: s.description ?? undefined,
                      meta: `${s.durationMin}m · ${formatCurrency(s.price)}`,
                      icon: <div className="w-3 h-3 rounded-full" style={{ background: s.color }} />,
                    }))}
                    value={draft.serviceId}
                    onChange={(v) => update({ serviceId: v, staffId: "", time: "" })}
                    placeholder="Search services..."
                    searchPlaceholder="Type a service name..."
                    emptyText="No services match your search."
                  />
                  {/* Service cards grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                    {services.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => update({ serviceId: s.id, staffId: "", time: "" })}
                        className={cn(
                          "text-left p-4 rounded-lg border-2 transition-all hover:shadow-md",
                          draft.serviceId === s.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30",
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-1.5 self-stretch rounded-full" style={{ background: s.color }} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-medium truncate">{s.name}</p>
                              <span className="font-semibold text-sm whitespace-nowrap">{formatCurrency(s.price)}</span>
                            </div>
                            {s.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.description}</p>}
                            <div className="flex items-center gap-2 mt-2">
                              <Badge variant="secondary" className="text-[10px]"><Clock className="w-2.5 h-2.5 mr-0.5" />{s.durationMin} min</Badge>
                              {s.categoryName && <Badge variant="outline" className="text-[10px]">{s.categoryName}</Badge>}
                            </div>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 1 — Staff */}
              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-semibold">Choose a staff member</h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {eligibleStaff.length} staff member{eligibleStaff.length === 1 ? "" : "s"} can deliver {selectedService?.name}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {eligibleStaff.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => update({ staffId: s.id, time: "" })}
                        className={cn(
                          "text-left p-4 rounded-lg border-2 transition-all hover:shadow-md flex items-center gap-3",
                          draft.staffId === s.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30",
                        )}
                      >
                        <div className="w-12 h-12 rounded-full flex items-center justify-center text-white font-medium shrink-0" style={{ background: s.color }}>
                          {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">{s.name}</p>
                          {s.bio && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{s.bio}</p>}
                        </div>
                        {draft.staffId === s.id && <Check className="w-4 h-4 text-primary shrink-0" />}
                      </button>
                    ))}
                  </div>
                  {eligibleStaff.length === 0 && (
                    <p className="text-center py-8 text-sm text-muted-foreground">No staff members are trained for this service.</p>
                  )}
                </div>
              )}

              {/* Step 2 — Date & Time */}
              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-xl font-semibold">Pick a date and time</h2>
                    <p className="text-sm text-muted-foreground mt-1">Real-time availability for {selectedStaff?.name}</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date</Label>
                    <Input type="date" value={draft.date} onChange={(e) => update({ date: e.target.value, time: "" })} />
                  </div>
                  {/* Date scroller */}
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {Array.from({ length: 14 }, (_, i) => {
                      const d = addDays(startOfDay(new Date()), i)
                      const selected = draft.date === format(d, "yyyy-MM-dd")
                      return (
                        <button
                          key={d.toISOString()}
                          onClick={() => update({ date: format(d, "yyyy-MM-dd"), time: "" })}
                          className={cn(
                            "shrink-0 w-16 py-2 rounded-lg border text-center transition-colors",
                            selected ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                          )}
                        >
                          <div className="text-[10px] uppercase text-muted-foreground">{format(d, "EEE")}</div>
                          <div className="text-sm font-semibold">{format(d, "d")}</div>
                          <div className="text-[10px] text-muted-foreground">{format(d, "MMM")}</div>
                        </button>
                      )
                    })}
                  </div>
                  <Separator />
                  {/* Slots */}
                  {slotsQuery.isLoading && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-10 rounded-md bg-muted/60 animate-pulse" />)}
                    </div>
                  )}
                  {slotsQuery.isError && <p className="text-sm text-destructive text-center py-4">Failed to load available times.</p>}
                  {slotsQuery.data && slotsQuery.data.length === 0 && (
                    <div className="text-center py-8">
                      <p className="text-sm text-muted-foreground mb-1">No available slots on this day.</p>
                      <p className="text-xs text-muted-foreground">Try another date or staff member.</p>
                    </div>
                  )}
                  {slotsQuery.data && slotsQuery.data.length > 0 && (
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-72 overflow-y-auto">
                      {slotsQuery.data.map((s) => {
                        const selected = draft.time === format(new Date(s.startTime), "HH:mm")
                        return (
                          <button
                            key={s.startTime}
                            onClick={() => update({ time: format(new Date(s.startTime), "HH:mm") })}
                            className={cn(
                              "py-2.5 rounded-md border text-sm transition-all font-medium",
                              selected ? "border-primary bg-primary text-primary-foreground shadow-sm" : "hover:bg-muted/50 hover:border-primary/30",
                            )}
                          >
                            {format(new Date(s.startTime), "h:mm a")}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3 — Customer */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-semibold">Select customer</h2>
                      <p className="text-sm text-muted-foreground mt-1">Search by name, email, or phone</p>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => setShowAddCustomer(true)}>
                      <UserPlus className="w-4 h-4 mr-1" /> Add new
                    </Button>
                  </div>
                  <SearchableCombobox
                    options={customers.map((c) => ({
                      value: c.id,
                      label: `${c.firstName} ${c.lastName}`,
                      description: c.email,
                      meta: c.phone ?? undefined,
                    }))}
                    value={draft.customerId}
                    onChange={(v) => update({ customerId: v })}
                    placeholder="Search customers..."
                    searchPlaceholder="Type a name, email, or phone..."
                    emptyText="No customers match your search."
                  />
                  {/* Customer cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 max-h-64 overflow-y-auto">
                    {customers.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => update({ customerId: c.id })}
                        className={cn(
                          "text-left p-3 rounded-lg border transition-all flex items-center gap-2",
                          draft.customerId === c.id ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                        )}
                      >
                        <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-xs font-medium shrink-0">
                          {c.firstName[0]}{c.lastName[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{c.firstName} {c.lastName}</p>
                          <p className="text-xs text-muted-foreground truncate">{c.email}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                  {/* Quick actions for selected customer */}
                  {selectedCustomer && (
                    <div className="flex gap-2 pt-2">
                      {selectedCustomer.phone && (
                        <>
                          <Button variant="outline" size="sm" asChild>
                            <a href={`tel:${selectedCustomer.phone}`}><Phone className="w-3.5 h-3.5 mr-1" />Call</a>
                          </Button>
                          <Button variant="outline" size="sm" asChild>
                            <a href={`https://wa.me/${selectedCustomer.phone.replace(/\D/g, "")}`} target="_blank"><MessageCircle className="w-3.5 h-3.5 mr-1" />WhatsApp</a>
                          </Button>
                        </>
                      )}
                      <Button variant="outline" size="sm" asChild>
                        <a href={`mailto:${selectedCustomer.email}`}><Mail className="w-3.5 h-3.5 mr-1" />Email</a>
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Step 4 — Summary & Payment */}
              {step === 4 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-semibold">Booking summary</h2>
                    <p className="text-sm text-muted-foreground mt-1">Review details, set pricing, and create the appointment</p>
                  </div>

                  {/* Summary card */}
                  <div className="rounded-lg border p-4 bg-muted/30 space-y-2 text-sm">
                    <Row label="Service" value={selectedService?.name ?? "—"} icon={Scissors} />
                    <Row label="Staff" value={selectedStaff?.name ?? "—"} icon={User} />
                    <Row label="Customer" value={selectedCustomer ? `${selectedCustomer.firstName} ${selectedCustomer.lastName}` : "—"} icon={User} />
                    <Row label="Date" value={draft.date ? format(parseISO(draft.date), "EEEE, MMMM d, yyyy") : "—"} icon={Calendar} />
                    <Row label="Time" value={draft.time ? format(new Date(`${draft.date}T${draft.time}`), "h:mm a") : "—"} icon={Clock} />
                    <Row label="Duration" value={`${selectedService?.durationMin ?? 0} min`} icon={Clock} />
                  </div>

                  {/* Pricing */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs"><Tag className="w-3 h-3 inline mr-1" />Discount</Label>
                      <Input type="number" min={0} step={0.01} value={draft.discount} onChange={(e) => update({ discount: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs"><DollarSign className="w-3 h-3 inline mr-1" />Tax</Label>
                      <Input type="number" min={0} step={0.01} value={draft.tax} onChange={(e) => update({ tax: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Payment</Label>
                      <SearchableCombobox
                        options={[
                          { value: "paid", label: "Paid" },
                          { value: "partial", label: "Partial" },
                          { value: "pay_later", label: "Pay Later" },
                        ]}
                        value={draft.paymentStatus}
                        onChange={(v) => update({ paymentStatus: v as Draft["paymentStatus"] })}
                        placeholder="Select..."
                        className="h-9"
                      />
                    </div>
                  </div>

                  {/* Price breakdown */}
                  <div className="rounded-lg border p-4 space-y-1.5 text-sm">
                    <div className="flex justify-between"><span className="text-muted-foreground">Base price</span><span>{formatCurrency(pricing.base)}</span></div>
                    {pricing.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−{formatCurrency(pricing.discount)}</span></div>}
                    {pricing.tax > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>+{formatCurrency(pricing.tax)}</span></div>}
                    <Separator className="my-2" />
                    <div className="flex justify-between font-semibold text-base"><span>Total</span><span>{formatCurrency(pricing.total)}</span></div>
                  </div>

                  {/* Status + reminders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <Label className="text-xs">Booking status</Label>
                      <SearchableCombobox
                        options={[
                          { value: "confirmed", label: "Confirmed" },
                          { value: "pending", label: "Pending" },
                          { value: "completed", label: "Completed" },
                          { value: "cancelled", label: "Cancelled" },
                          { value: "no_show", label: "No Show" },
                        ]}
                        value={draft.status}
                        onChange={(v) => update({ status: v as Draft["status"] })}
                        placeholder="Select..."
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs"><Bell className="w-3 h-3 inline mr-1" />Reminders</Label>
                      <div className="flex gap-3 text-sm">
                        <label className="flex items-center gap-1"><Switch checked={draft.reminderSms} onCheckedChange={(v) => update({ reminderSms: v })} /><span>SMS</span></label>
                        <label className="flex items-center gap-1"><Switch checked={draft.reminderEmail} onCheckedChange={(v) => update({ reminderEmail: v })} /><span>Email</span></label>
                        <label className="flex items-center gap-1"><Switch checked={draft.reminderWhatsapp} onCheckedChange={(v) => update({ reminderWhatsapp: v })} /><span>WhatsApp</span></label>
                      </div>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs"><StickyNote className="w-3 h-3 inline mr-1" />Notes (visible to customer)</Label>
                      <Textarea rows={2} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} placeholder="Customer-facing notes..." />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs"><Lock className="w-3 h-3 inline mr-1" />Internal notes (staff only)</Label>
                      <Textarea rows={2} value={draft.internalNotes} onChange={(e) => update({ internalNotes: e.target.value })} placeholder="Private staff notes..." />
                    </div>
                  </div>

                  {submitError && (
                    <div className="rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">{submitError}</div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Nav buttons */}
          <div className="flex items-center justify-between mt-4">
            <div className="flex gap-2">
              <Button variant="ghost" onClick={back} disabled={step === 0}>
                <ChevronLeft className="w-4 h-4 mr-1" />Back
              </Button>
              <Button variant="ghost" onClick={clearDraft} title="Reset form">
                <RotateCcw className="w-4 h-4 mr-1" />Reset
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => router.push("/appointments")}>
                <X className="w-4 h-4 mr-1" />Cancel
              </Button>
              {step < 4 ? (
                <Button onClick={next}>
                  Continue <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>
                  {createMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                  Create Appointment
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Live summary sidebar */}
        <div className="lg:col-span-1">
          <Card className="sticky top-4">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2"><Receipt className="w-4 h-4" />Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {selectedService ? (
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ background: selectedService.color }} />
                  <span className="font-medium">{selectedService.name}</span>
                </div>
              ) : <p className="text-muted-foreground text-xs">No service selected</p>}
              {selectedStaff && <p className="text-muted-foreground text-xs">{selectedStaff.name}</p>}
              {draft.time && <p className="text-muted-foreground text-xs">{format(parseISO(draft.date), "MMM d")} · {format(new Date(`${draft.date}T${draft.time}`), "h:mm a")}</p>}
              {selectedCustomer && <p className="text-muted-foreground text-xs">{selectedCustomer.firstName} {selectedCustomer.lastName}</p>}
              <Separator />
              <div className="flex justify-between"><span className="text-muted-foreground">Base</span><span>{formatCurrency(pricing.base)}</span></div>
              {pricing.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−{formatCurrency(pricing.discount)}</span></div>}
              {pricing.tax > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>+{formatCurrency(pricing.tax)}</span></div>}
              <Separator />
              <div className="flex justify-between font-semibold"><span>Total</span><span>{formatCurrency(pricing.total)}</span></div>
              <Badge variant={draft.paymentStatus === "paid" ? "default" : "secondary"} className="w-full justify-center capitalize">{draft.paymentStatus.replace("_", " ")}</Badge>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Add customer dialog */}
      <AddCustomerDialog open={showAddCustomer} onOpenChange={setShowAddCustomer} onAdded={onCustomerAdded} organizationId={organizationId} />
    </div>
  )
}

// ---------- Add Customer Dialog ----------
function AddCustomerDialog({
  open,
  onOpenChange,
  onAdded,
  organizationId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded: (c: Customer) => void
  organizationId: string
}) {
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "" })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.firstName || !form.lastName || !form.email) {
      setError("First name, last name, and email are required")
      return
    }
    setLoading(true)
    setError(null)
    const res = await fetch("/api/customers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, marketingOptIn: false }),
    })
    setLoading(false)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error ?? "Failed to add customer")
      return
    }
    const data = await res.json()
    onAdded({ id: data.id, ...form, phone: form.phone || null })
    setForm({ firstName: "", lastName: "", email: "", phone: "" })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><UserPlus className="w-4 h-4" />Add new customer</DialogTitle>
          <DialogDescription>Create a new customer record on the fly</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="add-first">First name *</Label>
              <Input id="add-first" required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="add-last">Last name *</Label>
              <Input id="add-last" required value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="add-email">Email *</Label>
            <Input id="add-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="add-phone">Phone</Label>
            <Input id="add-phone" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          {error && <p className="text-xs text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading}>{loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}Add customer</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ---------- Confirmation Screen ----------
function ConfirmationScreen({
  appointmentId,
  draft,
  service,
  staff,
  customer,
  pricing,
  onNew,
}: {
  appointmentId: string
  draft: Draft
  service?: Service
  staff?: Staff
  customer?: Customer
  pricing: { base: number; discount: number; tax: number; total: number }
  onNew: () => void
}) {
  const router = useRouter()
  const startTime = new Date(`${draft.date}T${draft.time}:00`)

  function printReceipt() {
    window.open(`/appointments/${appointmentId}/receipt`, "_blank")
  }

  return (
    <div className="max-w-2xl mx-auto">
      <Card>
        <CardContent className="p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <Check className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-semibold mb-1">Appointment created!</h2>
          <p className="text-sm text-muted-foreground mb-1">ID: <code className="bg-muted px-1.5 py-0.5 rounded text-xs">{appointmentId}</code></p>
          <p className="text-xs text-muted-foreground mb-6">A confirmation has been logged in the audit trail.</p>

          {/* Receipt */}
          <div className="text-left bg-muted/30 rounded-lg p-5 space-y-2 text-sm mb-6">
            <div className="flex justify-between font-medium border-b pb-2 mb-2">
              <span>{service?.name ?? "Service"}</span>
              <span>{formatCurrency(pricing.base)}</span>
            </div>
            <Row2 label="Customer" value={customer ? `${customer.firstName} ${customer.lastName}` : "—"} />
            <Row2 label="Email" value={customer?.email ?? "—"} />
            {customer?.phone && <Row2 label="Phone" value={customer.phone} />}
            <Row2 label="Staff" value={staff?.name ?? "—"} />
            <Row2 label="Date" value={format(startTime, "EEEE, MMMM d, yyyy")} />
            <Row2 label="Time" value={format(startTime, "h:mm a")} />
            <Row2 label="Duration" value={`${service?.durationMin ?? 0} min`} />
            <div className="border-t pt-2 mt-2 space-y-1">
              {pricing.discount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span>−{formatCurrency(pricing.discount)}</span></div>}
              {pricing.tax > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>+{formatCurrency(pricing.tax)}</span></div>}
              <div className="flex justify-between font-semibold text-base"><span>Total</span><span>{formatCurrency(pricing.total)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Payment</span><span className="capitalize">{draft.paymentStatus.replace("_", " ")}</span></div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={printReceipt} variant="outline" className="flex-1"><Printer className="w-4 h-4 mr-2" />Print receipt</Button>
            <Button onClick={() => router.push(`/appointments/${appointmentId}`)} className="flex-1"><Eye className="w-4 h-4 mr-2" />View details</Button>
            <Button onClick={onNew} variant="ghost" className="flex-1"><Calendar className="w-4 h-4 mr-2" />New appointment</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

// ---------- Helpers ----------
function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount)
}

function Row({ label, value, icon: Icon }: { label: string; value: string; icon?: typeof Calendar }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-muted-foreground flex items-center gap-1.5">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </span>
      <span className="font-medium text-right">{value}</span>
    </div>
  )
}

function Row2({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between"><span className="text-muted-foreground">{label}</span><span className="font-medium text-right">{value}</span></div>
}
