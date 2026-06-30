import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { StaffForm } from "@/components/staff/staff-form"
import { Card, CardContent } from "@/components/ui/card"

export default async function NewStaffPage() {
  const { org } = await requireOrg()
  const services = await db.service.findMany({
    where: { organizationId: org.id, isActive: true },
    orderBy: { name: "asc" },
  })
  const locations = await db.location.findMany({ where: { organizationId: org.id, isActive: true } })

  return (
    <PageContainer>
      <PageHeader title="Add staff member" description="Create a staff profile and assign services" />
      <Card>
        <CardContent className="p-6">
          <StaffForm organizationId={org.id} services={services} locations={locations} />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
