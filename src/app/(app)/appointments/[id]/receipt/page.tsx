import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { notFound } from "next/navigation"
import { format } from "date-fns"
import { Button } from "@/components/ui/button"
import { Printer, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { PrintButton } from "@/components/schedule-print/print-button"

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount) } catch { return `$${amount.toFixed(2)}` }
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { org } = await requireOrg()

  const appt = await db.appointment.findFirst({
    where: { id, organizationId: org.id },
    include: { service: true, staff: true, customer: true, location: true },
  })
  if (!appt) notFound()

  const subtotal = Math.max(0, appt.price - appt.discount)
  const total = subtotal + appt.tax

  return (
    <div className="min-h-screen bg-white text-black">
      <div className="print:hidden flex items-center justify-between p-4 border-b bg-muted/30">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/appointments/${appt.id}`}><ArrowLeft className="w-4 h-4 mr-1" />Back to appointment</Link>
        </Button>
        <PrintButton />
      </div>

      <div className="p-8 max-w-2xl mx-auto print:p-4">
        {/* Header */}
        <div className="text-center border-b-2 border-black pb-4 mb-6">
          <h1 className="text-3xl font-bold">{org.name}</h1>
          <p className="text-sm text-gray-600 mt-1">Booking Receipt</p>
        </div>

        {/* Receipt info */}
        <div className="flex justify-between text-xs text-gray-600 mb-6">
          <div>
            <div>Receipt #: <span className="font-mono">{appt.id.slice(-8).toUpperCase()}</span></div>
            <div>Issued: {format(new Date(), "MMM d, yyyy h:mm a")}</div>
          </div>
          <div className="text-right">
            <div>Appointment ID: <span className="font-mono">{appt.id}</span></div>
            <div>Status: <span className="capitalize font-medium">{appt.status.replace("_", " ")}</span></div>
          </div>
        </div>

        {/* Appointment details */}
        <table className="w-full text-sm border-collapse mb-6">
          <tbody>
            <tr className="border-b">
              <td className="py-2 text-gray-600 w-1/3">Service</td>
              <td className="py-2 font-medium">{appt.service.name}</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 text-gray-600">Date</td>
              <td className="py-2 font-medium">{format(appt.startTime, "EEEE, MMMM d, yyyy")}</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 text-gray-600">Time</td>
              <td className="py-2 font-medium">{format(appt.startTime, "h:mm a")} – {format(appt.endTime, "h:mm a")}</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 text-gray-600">Duration</td>
              <td className="py-2 font-medium">{appt.service.durationMin} minutes</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 text-gray-600">Staff</td>
              <td className="py-2 font-medium">{appt.staff?.name ?? "Not assigned"}</td>
            </tr>
            {appt.location && (
              <tr className="border-b">
                <td className="py-2 text-gray-600">Location</td>
                <td className="py-2 font-medium">{appt.location.name}</td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Customer */}
        <div className="mb-6">
          <h2 className="text-sm font-semibold uppercase text-gray-600 mb-2">Customer</h2>
          <div className="text-sm">
            <div className="font-medium">{appt.customer.firstName} {appt.customer.lastName}</div>
            <div className="text-gray-600">{appt.customer.email}</div>
            {appt.customer.phone && <div className="text-gray-600">{appt.customer.phone}</div>}
          </div>
        </div>

        {/* Pricing */}
        <div className="border-t-2 border-black pt-4">
          <h2 className="text-sm font-semibold uppercase text-gray-600 mb-3">Payment Summary</h2>
          <table className="w-full text-sm">
            <tbody>
              <tr>
                <td className="py-1.5 text-gray-600">Base price</td>
                <td className="py-1.5 text-right font-mono">{formatCurrency(appt.price, org.currency)}</td>
              </tr>
              {appt.discount > 0 && (
                <tr>
                  <td className="py-1.5 text-emerald-700">Discount</td>
                  <td className="py-1.5 text-right font-mono text-emerald-700">−{formatCurrency(appt.discount, org.currency)}</td>
                </tr>
              )}
              {appt.tax > 0 && (
                <tr>
                  <td className="py-1.5 text-gray-600">Tax</td>
                  <td className="py-1.5 text-right font-mono">+{formatCurrency(appt.tax, org.currency)}</td>
                </tr>
              )}
              <tr className="border-t-2 border-black">
                <td className="py-2 font-bold">Total</td>
                <td className="py-2 text-right font-bold text-lg font-mono">{formatCurrency(total, org.currency)}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-gray-600">Payment status</td>
                <td className="py-1.5 text-right font-medium capitalize">{appt.paymentStatus.replace("_", " ")}</td>
              </tr>
              {appt.depositPaid > 0 && (
                <tr>
                  <td className="py-1.5 text-gray-600">Deposit paid</td>
                  <td className="py-1.5 text-right font-mono">{formatCurrency(appt.depositPaid, org.currency)}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Notes */}
        {appt.notes && (
          <div className="mt-6 pt-4 border-t">
            <h2 className="text-sm font-semibold uppercase text-gray-600 mb-1">Notes</h2>
            <p className="text-sm">{appt.notes}</p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-8 pt-4 border-t text-center text-xs text-gray-500">
          <p>Thank you for booking with {org.name}!</p>
          <p className="mt-1">This receipt was generated on {format(new Date(), "MMM d, yyyy")}.</p>
        </div>
      </div>
    </div>
  )
}
