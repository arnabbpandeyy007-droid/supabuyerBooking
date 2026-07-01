import { requireOrg } from "@/lib/tenant"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { CustomerForm } from "@/components/customers/customer-form"
import { Card, CardContent } from "@/components/ui/card"

export default async function NewCustomerPage() {
  await requireOrg()
  return (
    <PageContainer>
      <PageHeader title="Add customer" description="Create a customer record manually" />
      <Card>
        <CardContent className="p-6">
          <CustomerForm />
        </CardContent>
      </Card>
    </PageContainer>
  )
}
