import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent } from "@/components/ui/card"
import { NewAppointmentForm } from "@/components/appointments/new-appointment-form"

export default async function NewAppointmentPage() {
  const { org } = await requireOrg()
  const [services, staff, customers] = await Promise.all([
    db.service.findMany({ where: { organizationId: org.id, isActive: true }, orderBy: { name: "asc" } }),
    db.staffProfile.findMany({ where: { organizationId: org.id, isActive: true }, include: { services: true }, orderBy: { name: "asc" } }),
    db.customer.findMany({ where: { organizationId: org.id }, orderBy: { lastName: "asc" } }),
  ])

  return (
    <PageContainer>
      <PageHeader title="New appointment" description="Create a booking on behalf of a customer (walk-in, phone, etc.)" />
      <Card>
        <CardContent className="p-6">
          <NewAppointmentForm organizationId={org.id} services={services} staff={staff} customers={customers} />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
