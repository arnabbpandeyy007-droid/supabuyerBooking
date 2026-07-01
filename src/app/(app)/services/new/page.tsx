import { requireOrg } from "@/lib/tenant"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { ServiceForm } from "@/components/services/service-form"
import { db } from "@/lib/db"
import { Card, CardContent } from "@/components/ui/card"

export default async function NewServicePage() {
  const { org } = await requireOrg()
  const categories = await db.serviceCategory.findMany({
    where: { organizationId: org.id },
    orderBy: { sortOrder: "asc" },
  })
  return (
    <PageContainer>
      <PageHeader title="New service" description="Create a new bookable service" />
      <Card>
        <CardContent className="p-6">
          <ServiceForm organizationId={org.id} categories={categories} />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
