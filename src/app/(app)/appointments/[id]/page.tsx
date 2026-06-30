import { notFound } from "next/navigation"
import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { format } from "date-fns"
import { ArrowLeft, Calendar, Clock, User, Mail, Phone, DollarSign, FileText } from "lucide-react"
import { AppointmentActions } from "@/components/appointments/appointment-actions"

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
      service: true,
      staff: true,
      customer: true,
      location: true,
      payments: true,
      reviews: true,
      notifications: true,
    },
  })
  if (!appt) notFound()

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
              <p className="font-medium">{appt.customer.firstName} {appt.customer.lastName}</p>
              <Row icon={Mail} label="Email">{appt.customer.email}</Row>
              {appt.customer.phone && <Row icon={Phone} label="Phone">{appt.customer.phone}</Row>}
              <Button variant="outline" size="sm" className="w-full mt-3" asChild>
                <Link href={`/customers`}>View customer</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <AppointmentActions appointmentId={appt.id} status={appt.status} />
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
