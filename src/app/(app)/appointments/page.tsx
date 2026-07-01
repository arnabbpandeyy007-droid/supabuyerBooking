import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { AppointmentsTable } from "@/components/appointments/appointments-table"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Plus } from "lucide-react"

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { org } = await requireOrg()
  const { status } = await searchParams
  const statusFilter = status && ["pending", "confirmed", "completed", "cancelled", "no_show"].includes(status) ? status : undefined

  const appointments = await db.appointment.findMany({
    where: {
      organizationId: org.id,
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    include: {
      service: true,
      staff: true,
      customer: true,
    },
    orderBy: { startTime: "desc" },
    take: 200,
  })

  return (
    <PageContainer>
      <PageHeader
        title="Appointments"
        description={`${appointments.length} appointment${appointments.length === 1 ? "" : "s"}${statusFilter ? ` · ${statusFilter.replace("_", " ")}` : ""}`}
        actions={
          <Button asChild>
            <Link href="/appointments/new"><Plus className="w-4 h-4 mr-2" />New appointment</Link>
          </Button>
        }
      />
      <AppointmentsTable appointments={appointments} currentStatus={statusFilter} currency={org.currency} />
    </PageContainer>
  )
}
