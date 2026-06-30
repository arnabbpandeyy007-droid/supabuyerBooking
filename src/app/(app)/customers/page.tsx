import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { CustomersTable } from "@/components/customers/customers-table"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Plus } from "lucide-react"

export default async function CustomersPage() {
  const { org } = await requireOrg()
  const customers = await db.customer.findMany({
    where: { organizationId: org.id },
    include: {
      _count: { select: { appointments: true } },
      appointments: {
        where: { status: { in: ["pending", "confirmed"] } },
        orderBy: { startTime: "asc" },
        take: 1,
        include: { service: true },
      },
    },
    orderBy: { createdAt: "desc" },
  })

  return (
    <PageContainer>
      <PageHeader
        title="Customers"
        description={`${customers.length} customer${customers.length === 1 ? "" : "s"}`}
        actions={
          <Button asChild>
            <Link href="/customers/new"><Plus className="w-4 h-4 mr-2" />Add customer</Link>
          </Button>
        }
      />
      <CustomersTable customers={customers} />
    </PageContainer>
  )
}
