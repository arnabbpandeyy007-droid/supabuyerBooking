import { notFound } from "next/navigation"
import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { format } from "date-fns"
import { ArrowLeft, Calendar, Clock, User, Mail, Phone, DollarSign, FileText, UserX, Sparkles, Repeat } from "lucide-react"
import { AppointmentActions } from "@/components/appointments/appointment-actions"
import { ReassignStaff } from "@/components/appointments/reassign-staff"
import { MoveAppointmentButton } from "@/components/appointments/move-appointment-button"
import { EditAppointmentButton } from "@/components/appointments/edit-appointment-button"

const STATUS_TONES: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  completed: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  cancelled: "bg-muted text-muted-foreground",
  no_show: "bg-red-500/10 text-red-700 dark:text-red-400",
}

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount) } catch { return `$${amount.toFixed(2)}` }
}

export default async function AppointmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { org, user } = await requireOrg()

  const appt = await db.appointment.findFirst({
    where: { id, organizationId: org.id },
    include: {
      service: { include: { staffServices: { include: { staff: true } } } },
      staff: true,
      customer: true,
      location: true,
      payments: true,
      reviews: true,
      notifications: true,
    },
  })
  if (!appt) notFound()

  // Fetch lists for edit dialog + customer history
  const [allServices, allStaff, allCustomers, customerHistory] = await Promise.all([
    db.service.findMany({ where: { organizationId: org.id, isActive: true }, orderBy: { name: "asc" } }),
    db.staffProfile.findMany({ where: { organizationId: org.id, isActive: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ where: { organizationId: org.id }, orderBy: { lastName: "asc" } }),
    db.appointment.findMany({
      where: {
        organizationId: org.id,
        customerId: appt.customerId,
        id: { not: appt.id },
      },
      select: { id: true, status: true, startTime: true, serviceId: true },
      orderBy: { startTime: "desc" },
      take: 10,
    }),
  ])
  const priorCount = customerHistory.length
  const noShowCount = customerHistory.filter((a) => a.status === "no_show").length
  const completedCount = customerHistory.filter((a) => a.status === "completed").length
  const isFirstTime = priorCount === 0

  return (
    <PageContainer>
      <Button variant="ghost" size="sm" asChild className="mb-2">
        <Link href="/appointments"><ArrowLeft className="w-4 h-4 mr-1" />Back to appointments</Link>
      </Button>

      <PageHeader
        title={appt.service.name}
        description={`${format(appt.startTime, "EEEE, MMMM d, yyyy")} · ${format(appt.startTime, "h:mm a")} – ${format(appt.endTime, "h:mm a")}`}
        actions={
          <Badge variant="secondary" className={`capitalize ${STATUS_TONES[appt.status] ?? ""}`}>
            {appt.status.replace("_", " ")}
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Row icon={Calendar} label="Service">{appt.service.name} · {appt.service.durationMin} min</Row>
              <Row icon={Clock} label="When">
                {format(appt.startTime, "EEE, MMM d, yyyy h:mm a")} – {format(appt.endTime, "h:mm a")}
              </Row>
              {appt.staff && <Row icon={User} label="Staff">{appt.staff.name}</Row>}
              {appt.location && <Row icon={Calendar} label="Location">{appt.location.name}</Row>}
              <Row icon={DollarSign} label="Price">{formatCurrency(appt.price, org.currency)}{appt.depositPaid > 0 ? ` · ${formatCurrency(appt.depositPaid, org.currency)} deposit paid` : ""}</Row>
              <Row icon={FileText} label="Source"><Badge variant="outline" className="capitalize text-[10px]">{appt.source.replace("_", " ")}</Badge></Row>
              {appt.notes && (
                <div className="pt-2 border-t">
                  <p className="text-xs text-muted-foreground mb-1">Notes</p>
                  <p className="text-sm">{appt.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {appt.notifications.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notifications sent</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {appt.notifications.map((n) => (
                    <li key={n.id} className="py-2 flex items-center justify-between">
                      <div>
                        <p className="font-medium capitalize">{n.channel}</p>
                        <p className="text-xs text-muted-foreground">{n.subject ?? n.to}</p>
                      </div>
                      <Badge variant="secondary" className={`text-[10px] ${n.status === "sent" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : n.status === "failed" ? "bg-red-500/10 text-red-700 dark:text-red-400" : ""}`}>
                        {n.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <p className="font-medium">{appt.customer.firstName} {appt.customer.lastName}</p>
                {isFirstTime ? (
                  <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[10px]">
                    <Sparkles className="w-3 h-3 mr-1" />First-time
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-[10px]">Returning · {priorCount} prior</Badge>
                )}
              </div>
              <Row icon={Mail} label="Email">{appt.customer.email}</Row>
              {appt.customer.phone && <Row icon={Phone} label="Phone">{appt.customer.phone}</Row>}
              {noShowCount > 0 && (
                <div className="mt-2 p-2 rounded-md bg-red-500/5 border border-red-500/20">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
                    <UserX className="w-3.5 h-3.5" />
                    {noShowCount} no-show{noShowCount === 1 ? "" : "s"} in history
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">Consider reminder calls or deposit requirement.</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
                <div className="text-center p-2 rounded bg-muted/40">
                  <div className="font-semibold text-sm">{completedCount}</div>
                  <div className="text-muted-foreground">completed</div>
                </div>
                <div className="text-center p-2 rounded bg-muted/40">
                  <div className="font-semibold text-sm">{priorCount}</div>
                  <div className="text-muted-foreground">total prior</div>
                </div>
              </div>
              <Button variant="outline" size="sm" className="w-full mt-3" asChild>
                <Link href={`/appointments/new?customer=${appt.customerId}&service=${appt.serviceId}`}>
                  <Repeat className="w-3.5 h-3.5 mr-1" />Rebook this customer
                </Link>
              </Button>
            </CardContent>
          </Card>

          {appt.status !== "cancelled" && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Reassign staff</CardTitle>
              </CardHeader>
              <CardContent>
                <ReassignStaff
                  appointmentId={appt.id}
                  currentStaffId={appt.staffId}
                  staff={appt.service.staffServices.map((ss) => ({ id: ss.staff.id, name: ss.staff.name }))}
                  serviceName={appt.service.name}
                />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <EditAppointmentButton
                appointmentId={appt.id}
                current={{
                  serviceId: appt.serviceId,
                  staffId: appt.staffId ?? "",
                  customerId: appt.customerId,
                  startTime: appt.startTime,
                  notes: appt.notes,
                  internalNotes: appt.internalNotes,
                  discount: appt.discount,
                  tax: appt.tax,
                  paymentStatus: appt.paymentStatus,
                  status: appt.status,
                }}
                services={allServices.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price }))}
                staff={allStaff.map((s) => ({ id: s.id, name: s.name }))}
                customers={allCustomers.map((c) => ({ id: c.id, firstName: c.firstName, lastName: c.lastName, email: c.email }))}
              />
              <MoveAppointmentButton
                appointmentId={appt.id}
                currentStartTime={appt.startTime}
                currentStaffId={appt.staffId}
                staff={appt.service.staffServices.map((ss) => ({ id: ss.staff.id, name: ss.staff.name }))}
                disabled={appt.status === "cancelled"}
              />
              <AppointmentActions
                appointmentId={appt.id}
                status={appt.status}
                snapshot={{
                  serviceId: appt.serviceId,
                  staffId: appt.staffId ?? "",
                  customerId: appt.customerId,
                  startTime: appt.startTime.toISOString(),
                  status: appt.status,
                  source: appt.source,
                  notes: appt.notes,
                  internalNotes: appt.internalNotes,
                  discount: appt.discount,
                  tax: appt.tax,
                  paymentStatus: appt.paymentStatus,
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}

function Row({ icon: Icon, label, children }: { icon: typeof Calendar; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <Icon className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <span className="text-muted-foreground">{label}: </span>
        <span>{children}</span>
      </div>
    </div>
  )
}
