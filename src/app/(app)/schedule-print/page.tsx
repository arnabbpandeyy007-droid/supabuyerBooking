import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { format, isToday } from "date-fns"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft, Printer } from "lucide-react"
import { notFound } from "next/navigation"
import { PrintButton } from "@/components/schedule-print/print-button"

export default async function SchedulePrintPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const { org } = await requireOrg()
  const { date } = await searchParams
  const targetDate = date && !isNaN(Date.parse(date)) ? new Date(date) : new Date()
  targetDate.setHours(0, 0, 0, 0)
  const endOfDay = new Date(targetDate)
  endOfDay.setHours(23, 59, 59, 999)

  const [appointments, staff] = await Promise.all([
    db.appointment.findMany({
      where: {
        organizationId: org.id,
        startTime: { gte: targetDate, lte: endOfDay },
        status: { notIn: ["cancelled"] },
      },
      include: { service: true, staff: true, customer: true, location: true },
      orderBy: { startTime: "asc" },
    }),
    db.staffProfile.findMany({ where: { organizationId: org.id, isActive: true }, orderBy: { name: "asc" } }),
  ])

  const dayLabel = isToday(targetDate) ? "Today" : format(targetDate, "EEEE, MMMM d, yyyy")

  // Group by staff
  const byStaff = new Map<string, typeof appointments>()
  for (const a of appointments) {
    const key = a.staffId ?? "unassigned"
    if (!byStaff.has(key)) byStaff.set(key, [])
    byStaff.get(key)!.push(a)
  }

  const totalRevenue = appointments
    .filter((a) => ["completed", "confirmed"].includes(a.status))
    .reduce((sum, a) => sum + a.price, 0)

  function formatCurrency(amount: number) {
    try { return new Intl.NumberFormat("en-US", { style: "currency", currency: org.currency }).format(amount) } catch { return `$${amount.toFixed(2)}` }
  }

  return (
    <div className="min-h-screen bg-white text-black print:p-0">
      {/* Screen-only header with back + print buttons */}
      <div className="print:hidden flex items-center justify-between p-4 border-b bg-muted/30">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/calendar"><ArrowLeft className="w-4 h-4 mr-1" />Back to calendar</Link>
        </Button>
        <PrintButton />
      </div>

      {/* Print header */}
      <div className="p-6 print:p-4 max-w-3xl mx-auto">
        <div className="border-b-2 border-black pb-3 mb-4">
          <h1 className="text-2xl font-bold">{org.name}</h1>
          <div className="flex justify-between items-end mt-1">
            <p className="text-sm">Daily schedule — {dayLabel}</p>
            <p className="text-xs text-gray-600">Generated {format(new Date(), "MMM d, yyyy h:mm a")}</p>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-3 gap-3 mb-5 text-sm">
          <div className="border rounded p-2">
            <div className="text-xs text-gray-600">Total appointments</div>
            <div className="text-xl font-bold">{appointments.length}</div>
          </div>
          <div className="border rounded p-2">
            <div className="text-xs text-gray-600">Staff working</div>
            <div className="text-xl font-bold">{byStaff.size}</div>
          </div>
          <div className="border rounded p-2">
            <div className="text-xs text-gray-600">Expected revenue</div>
            <div className="text-xl font-bold">{formatCurrency(totalRevenue)}</div>
          </div>
        </div>

        {appointments.length === 0 ? (
          <p className="text-center py-12 text-gray-500">No appointments scheduled for this day.</p>
        ) : (
          <div className="space-y-4">
            {staff.filter((s) => byStaff.has(s.id)).map((s) => {
              const list = byStaff.get(s.id) ?? []
              return (
                <div key={s.id} className="break-inside-avoid">
                  <div className="flex items-center gap-2 mb-2 pb-1 border-b">
                    <div className="w-3 h-3 rounded-full" style={{ background: s.color }} />
                    <h2 className="font-semibold text-base">{s.name}</h2>
                    <span className="text-xs text-gray-500 ml-auto">{list.length} appointment{list.length === 1 ? "" : "s"}</span>
                  </div>
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b text-left text-xs text-gray-600">
                        <th className="py-1 pr-2 w-24">Time</th>
                        <th className="py-1 pr-2">Customer</th>
                        <th className="py-1 pr-2">Service</th>
                        <th className="py-1 pr-2 w-20">Duration</th>
                        <th className="py-1 w-16 text-right">Price</th>
                        <th className="py-1 w-20 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((a) => (
                        <tr key={a.id} className="border-b border-gray-200">
                          <td className="py-1.5 pr-2 font-mono text-xs">
                            {format(a.startTime, "h:mm a")}<br />
                            <span className="text-gray-500">{format(a.endTime, "h:mm a")}</span>
                          </td>
                          <td className="py-1.5 pr-2">
                            <div className="font-medium">{a.customer.firstName} {a.customer.lastName}</div>
                            {a.customer.phone && <div className="text-xs text-gray-500">{a.customer.phone}</div>}
                          </td>
                          <td className="py-1.5 pr-2">{a.service.name}</td>
                          <td className="py-1.5 pr-2 text-xs">{a.service.durationMin}m</td>
                          <td className="py-1.5 text-right text-xs">{formatCurrency(a.price)}</td>
                          <td className="py-1.5 text-center text-xs capitalize">{a.status.replace("_", " ")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })}
            {byStaff.has("unassigned") && (
              <div>
                <h2 className="font-semibold text-base mb-2 pb-1 border-b">Unassigned</h2>
                <table className="w-full text-sm border-collapse">
                  <tbody>
                    {byStaff.get("unassigned")!.map((a) => (
                      <tr key={a.id} className="border-b border-gray-200">
                        <td className="py-1.5 pr-2 font-mono text-xs">{format(a.startTime, "h:mm a")}</td>
                        <td className="py-1.5 pr-2 font-medium">{a.customer.firstName} {a.customer.lastName}</td>
                        <td className="py-1.5 pr-2">{a.service.name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 pt-3 border-t text-xs text-gray-500 print:fixed print:bottom-2 print:left-0 print:right-0 print:text-center">
          {org.name} · {dayLabel} · Page 1 of 1
        </div>
      </div>
    </div>
  )
}
