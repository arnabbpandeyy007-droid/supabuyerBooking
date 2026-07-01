"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { addDays, format, isToday, isTomorrow, startOfDay } from "date-fns"
import { Clock, DollarSign, User, Calendar, ChevronRight, ChevronLeft, Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Skeleton } from "@/components/ui/skeleton"

type ServiceItem = {
  id: string
  name: string
  description: string | null
  durationMin: number
  price: number
  color: string
  categoryName: string
}
type StaffItem = {
  id: string
  name: string
  bio: string | null
  color: string
  serviceIds: string[]
}
type Org = { id: string; name: string; slug: string; currency: string; primaryColor: string }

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
  return format(d, "EEE, MMM d")
}

const STEPS = ["Service", "Staff", "Date & Time", "Your details", "Confirm"] as const

export function BookingWizard({
  organization,
  services,
  staff,
}: {
  organization: Org
  services: ServiceItem[]
  staff: StaffItem[]
}) {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [staffId, setStaffId] = useState<string | null>(null) // null = any
  const [date, setDate] = useState<Date>(() => {
    // Default to tomorrow to avoid past-slot edge cases on the same day
    const t = new Date()
    t.setDate(t.getDate() + 1)
    return startOfDay(t)
  })
  const [slot, setSlot] = useState<{ startTime: string; endTime: string; staffId?: string } | null>(null)
  const [customer, setCustomer] = useState({ firstName: "", lastName: "", email: "", phone: "", notes: "" })
  const [bookingError, setBookingError] = useState<string | null>(null)

  const selectedService = services.find((s) => s.id === serviceId)

  // Date picker: next 14 days
  const dayOptions = Array.from({ length: 14 }, (_, i) => addDays(startOfDay(new Date()), i))

  // Load availability when entering step 2 (Date & Time)
  const slotsQuery = useQuery({
    queryKey: ["availability", organization.slug, serviceId, staffId, format(date, "yyyy-MM-dd")],
    enabled: step === 2 && !!serviceId,
    queryFn: async () => {
      const res = await fetch("/api/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: organization.slug,
          serviceId,
          staffId: staffId ?? undefined,
          date: date.toISOString(),
        }),
      })
      if (!res.ok) throw new Error("Failed to load slots")
      const data = await res.json()
      return data.slots as { startTime: string; endTime: string; staffId: string; staffName?: string }[]
    },
  })

  const bookMutation = useMutation({
    mutationFn: async () => {
      // If user picked "Any available", use the staffId from the chosen slot
      const effectiveStaffId = staffId ?? slot?.staffId
      if (!effectiveStaffId) throw new Error("No staff available for this slot")
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: organization.slug,
          serviceId,
          staffId: effectiveStaffId,
          startTime: slot!.startTime,
          customer,
          notes: customer.notes,
        }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error ?? "Booking failed")
      }
      return res.json()
    },
    onSuccess: () => {
      toast.success("Appointment booked!")
      setBookingError(null)
    },
    onError: (err: Error) => {
      setBookingError(err.message)
      toast.error(err.message)
    },
  })

  function next() {
    if (step === 0 && !serviceId) return toast.error("Pick a service first")
    if (step === 2 && !slot) return toast.error("Pick a time first")
    if (step === 3) {
      if (!customer.firstName || !customer.lastName || !customer.email) {
        return toast.error("First name, last name, and email are required")
      }
    }
    setStep((s) => Math.min(s + 1, 4))
  }
  function back() {
    setStep((s) => Math.max(s - 1, 0))
  }
  function confirmBooking() {
    if (!serviceId || !slot) {
      toast.error("Missing booking details — please start over.")
      return
    }
    bookMutation.mutate()
  }

  // Confirmation screen
  if (step === 4 && bookMutation.isSuccess) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center px-4 py-12">
        <Card className="max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-500/10 text-emerald-600 flex items-center justify-center mx-auto mb-4">
              <Check className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-semibold mb-2">Booking confirmed!</h2>
            <p className="text-muted-foreground mb-6">
              We've sent a confirmation to <strong>{customer.email}</strong>.
            </p>
            <div className="text-left bg-muted/40 rounded-lg p-4 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">Service</span><span className="font-medium">{selectedService?.name}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">When</span><span className="font-medium">{slot ? format(new Date(slot.startTime), "EEE, MMM d · h:mm a") : ""}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Duration</span><span className="font-medium">{selectedService?.durationMin} min</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">Price</span><span className="font-medium">{formatCurrency(selectedService?.price ?? 0, organization.currency)}</span></div>
            </div>
            <Button className="w-full mt-6" variant="outline" onClick={() => router.push(`/book/${organization.slug}`)}>
              Book another
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/30">
      {/* Brand bar */}
      <header className="border-b bg-background">
        <div className="container mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center text-white" style={{ background: organization.primaryColor }}>
            <Calendar className="w-4 h-4" />
          </div>
          <div>
            <h1 className="font-semibold leading-none">{organization.name}</h1>
            <p className="text-xs text-muted-foreground mt-1">Book your appointment</p>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-2xl">
        {/* Steps indicator */}
        <div className="flex items-center gap-1 mb-6 text-xs">
          {STEPS.map((label, i) => (
            <div key={label} className="flex items-center gap-1 flex-1">
              <div className={cn("flex items-center gap-1", i <= step ? "text-foreground" : "text-muted-foreground")}>
                <div className={cn("w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-medium border", i < step ? "bg-primary text-primary-foreground border-primary" : i === step ? "border-primary text-primary" : "border-muted-foreground/30")}>
                  {i < step ? <Check className="w-3 h-3" /> : i + 1}
                </div>
                <span className="hidden sm:inline">{label}</span>
              </div>
              {i < STEPS.length - 1 && <div className="h-px flex-1 bg-border" />}
            </div>
          ))}
        </div>

        <Card>
          <CardContent className="p-5">
            {/* Step 0 — Service */}
            {step === 0 && (
              <div>
                <h2 className="font-semibold mb-3">Choose a service</h2>
                <div className="space-y-2">
                  {services.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => {
                        setServiceId(s.id)
                        setStaffId(null)
                        setSlot(null)
                      }}
                      className={cn(
                        "w-full text-left p-3 rounded-lg border transition-colors flex items-start gap-3",
                        serviceId === s.id ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                      )}
                    >
                      <div className="w-1 self-stretch rounded-full" style={{ background: s.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-medium truncate">{s.name}</p>
                          <span className="text-sm font-medium whitespace-nowrap">{formatCurrency(s.price, organization.currency)}</span>
                        </div>
                        {s.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{s.description}</p>}
                        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {s.durationMin} min</span>
                          <Badge variant="outline" className="text-[10px]">{s.categoryName}</Badge>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 1 — Staff */}
            {step === 1 && (
              <div>
                <h2 className="font-semibold mb-3">Pick a staff member</h2>
                <div className="space-y-2">
                  <button
                    onClick={() => { setStaffId(null); setSlot(null) }}
                    className={cn(
                      "w-full text-left p-3 rounded-lg border transition-colors flex items-center gap-3",
                      staffId === null ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                    )}
                  >
                    <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">Any available staff</p>
                      <p className="text-xs text-muted-foreground">Maximize your options</p>
                    </div>
                  </button>
                  {staff
                    .filter((s) => s.serviceIds.includes(serviceId!))
                    .map((s) => (
                      <button
                        key={s.id}
                        onClick={() => { setStaffId(s.id); setSlot(null) }}
                        className={cn(
                          "w-full text-left p-3 rounded-lg border transition-colors flex items-center gap-3",
                          staffId === s.id ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                        )}
                      >
                        <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-medium" style={{ background: s.color }}>
                          {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{s.name}</p>
                          {s.bio && <p className="text-xs text-muted-foreground line-clamp-1">{s.bio}</p>}
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Step 2 — Date & Time */}
            {step === 2 && (
              <div>
                <h2 className="font-semibold mb-3">Pick a date and time</h2>

                {/* Date scroller */}
                <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 mb-4">
                  {dayOptions.map((d) => (
                    <button
                      key={d.toISOString()}
                      onClick={() => { setDate(d); setSlot(null) }}
                      className={cn(
                        "shrink-0 w-16 py-2 rounded-lg border text-center transition-colors",
                        format(date, "yyyy-MM-dd") === format(d, "yyyy-MM-dd") ? "border-primary bg-primary/5" : "hover:bg-muted/50",
                      )}
                    >
                      <div className="text-[10px] uppercase text-muted-foreground">{format(d, "EEE")}</div>
                      <div className="text-sm font-semibold">{format(d, "d")}</div>
                      <div className="text-[10px] text-muted-foreground">{format(d, "MMM")}</div>
                    </button>
                  ))}
                </div>

                {/* Slots */}
                {slotsQuery.isLoading && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9" />)}
                  </div>
                )}
                {slotsQuery.isError && (
                  <p className="text-sm text-destructive text-center py-8">Failed to load available times.</p>
                )}
                {slotsQuery.data && slotsQuery.data.length === 0 && (
                  <div className="text-center py-10">
                    <p className="text-sm text-muted-foreground mb-1">No available slots on {formatDayLabel(date)}.</p>
                    <p className="text-xs text-muted-foreground">Try another day or staff member.</p>
                  </div>
                )}
                {slotsQuery.data && slotsQuery.data.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-72 overflow-y-auto">
                    {slotsQuery.data.map((s) => {
                      const selected = slot?.startTime === s.startTime
                      return (
                        <button
                          key={s.startTime}
                          onClick={() => setSlot({ startTime: s.startTime, endTime: s.endTime, staffId: s.staffId })}
                          className={cn(
                            "py-2 rounded-md border text-sm transition-colors",
                            selected ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted/50",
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

            {/* Step 3 — Customer details */}
            {step === 3 && (
              <div>
                <h2 className="font-semibold mb-3">Your details</h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName">First name *</Label>
                    <Input id="firstName" required value={customer.firstName} onChange={(e) => setCustomer({ ...customer, firstName: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lastName">Last name *</Label>
                    <Input id="lastName" required value={customer.lastName} onChange={(e) => setCustomer({ ...customer, lastName: e.target.value })} />
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input id="email" type="email" required value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} />
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <Label htmlFor="phone">Phone (optional)</Label>
                    <Input id="phone" type="tel" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} />
                  </div>
                  <div className="space-y-1.5 col-span-2">
                    <Label htmlFor="notes">Notes (optional)</Label>
                    <Textarea id="notes" rows={3} value={customer.notes} onChange={(e) => setCustomer({ ...customer, notes: e.target.value })} placeholder="Anything we should know?" />
                  </div>
                </div>
              </div>
            )}

            {/* Step 4 — Confirm */}
            {step === 4 && (
              <div>
                <h2 className="font-semibold mb-3">Confirm your booking</h2>
                <div className="space-y-2 text-sm">
                  <Row label="Service" value={selectedService?.name ?? ""} />
                  <Row label="Staff" value={staffId ? staff.find((s) => s.id === staffId)?.name ?? "Any" : "Any available"} />
                  <Row label="Date" value={slot ? format(new Date(slot.startTime), "EEEE, MMMM d, yyyy") : ""} />
                  <Row label="Time" value={slot ? `${format(new Date(slot.startTime), "h:mm a")} – ${format(new Date(slot.endTime), "h:mm a")}` : ""} />
                  <Row label="Duration" value={`${selectedService?.durationMin} min`} />
                  <Row label="Customer" value={`${customer.firstName} ${customer.lastName}`} />
                  <Row label="Email" value={customer.email} />
                  <Row label="Price" value={formatCurrency(selectedService?.price ?? 0, organization.currency)} />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Nav buttons */}
        {step < 4 && (
          <div className="flex items-center justify-between mt-4">
            <Button variant="ghost" onClick={back} disabled={step === 0}>
              <ChevronLeft className="w-4 h-4 mr-1" /> Back
            </Button>
            <Button onClick={next} disabled={bookMutation.isPending}>
              Continue <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        )}

        {/* Step 4 — Confirm action */}
        {step === 4 && !bookMutation.isSuccess && (
          <>
            {bookingError && (
              <div className="mt-4 rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">
                <p className="font-medium mb-1">Booking failed</p>
                <p>{bookingError}</p>
                <p className="mt-2 text-xs">Go back and pick a different time.</p>
              </div>
            )}
            <div className="flex items-center justify-between mt-4">
              <Button variant="ghost" onClick={back}>
                <ChevronLeft className="w-4 h-4 mr-1" /> Back
              </Button>
              <Button onClick={confirmBooking} disabled={bookMutation.isPending}>
                {bookMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
                {bookingError ? "Try again" : "Confirm booking"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-2 border-b last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value}</span>
    </div>
  )
}
