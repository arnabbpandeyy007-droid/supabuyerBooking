import { notFound } from "next/navigation"
import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import Link from "next/link"
import { format } from "date-fns"
import { ArrowLeft, Mail, Phone, Calendar, Clock, CheckCircle2, XCircle, AlertTriangle, DollarSign, Plus } from "lucide-react"
import { EditCustomerButton } from "@/components/customers/edit-customer-button"

const STATUS_TONES: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  completed: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  cancelled: "bg-muted text-muted-foreground",
  no_show: "bg-red-500/10 text-red-700 dark:text-red-400",
}

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount) } catch { return `₹${amount}` }
}

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { org } = await requireOrg()

  const customer = await db.customer.findFirst({
    where: { id, organizationId: org.id },
    include: {
      appointments: {
        include: { service: true, staff: true },
        orderBy: { startTime: "desc" },
        take: 20,
      },
      _count: { select: { appointments: true } },
    },
  })
  if (!customer) notFound()

  const totalSpend = customer.appointments
    .filter(a => a.status !== "cancelled")
    .reduce((s, a) => s + (a.total || a.price), 0)
  const completedCount = customer.appointments.filter(a => a.status === "completed").length
  const noShowCount = customer.appointments.filter(a => a.status === "no_show").length
  const cancelledCount = customer.appointments.filter(a => a.status === "cancelled").length

  return (
    <PageContainer>
      <Button variant="ghost" size="sm" asChild className="mb-2">
        <Link href="/customers"><ArrowLeft className="w-4 h-4 mr-1" />Back to customers</Link>
      </Button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <Avatar className="w-14 h-14">
            <AvatarFallback className="text-lg">
              {customer.firstName[0]}{customer.lastName[0]}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-semibold">{customer.firstName} {customer.lastName}</h1>
            <p className="text-sm text-muted-foreground">{customer.email}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <EditCustomerButton customer={customer} />
          <Button asChild>
            <Link href={`/appointments/new?customer=${customer.id}`}>
              <Plus className="w-4 h-4 mr-1" />Book appointment
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: stats + info */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">Stats</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <StatRow icon={DollarSign} label="Total spend" value={formatCurrency(totalSpend, org.currency)} />
              <StatRow icon={Calendar} label="Total bookings" value={String(customer._count.appointments)} />
              <StatRow icon={CheckCircle2} label="Completed" value={String(completedCount)} />
              <StatRow icon={AlertTriangle} label="No-shows" value={String(noShowCount)} />
              <StatRow icon={XCircle} label="Cancelled" value={String(cancelledCount)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-base">Contact</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                <Mail className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span className="truncate">{customer.email}</span>
              </div>
              {customer.phone && (
                <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                  <Phone className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">{customer.phone}</span>
                </div>
              )}
              {customer.notes && (
                <div className="pt-2 border-t">
                  <p className="text-xs text-muted-foreground mb-1">Notes</p>
                  <p className="text-sm">{customer.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: appointment history */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Appointment History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y">
                {customer.appointments.map((a) => (
                  <Link
                    key={a.id}
                    href={`/appointments/${a.id}`}
                    className="flex items-center gap-3 p-3 hover:bg-muted/30 transition-colors"
                  >
                    <div className="w-1 h-10 rounded-full shrink-0" style={{ background: a.service.color }} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm truncate">{a.service.name}</span>
                        <Badge variant="secondary" className={`text-[10px] capitalize ${STATUS_TONES[a.status] ?? ""}`}>
                          {a.status.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(a.startTime, "EEE, MMM d · h:mm a")}
                        {a.staff ? ` · ${a.staff.name}` : ""}
                      </p>
                    </div>
                    <span className="text-xs font-semibold whitespace-nowrap">{formatCurrency(a.total || a.price, org.currency)}</span>
                  </Link>
                ))}
                {customer.appointments.length === 0 && (
                  <div className="py-12 text-center">
                    <Calendar className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground">No appointments yet</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}

function StatRow({ icon: Icon, label, value }: { icon: typeof Calendar; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="flex items-center gap-2 text-muted-foreground">
        <Icon className="w-3.5 h-3.5" />
        {label}
      </span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}
