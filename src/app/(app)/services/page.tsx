import { requireOrg, withOrg, writeAuditLog } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { ServicesTable } from "@/components/services/services-table"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Plus } from "lucide-react"
import { redirect } from "next/navigation"

export default async function ServicesPage() {
  const { org, role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  const services = await db.service.findMany({
    where: { organizationId: org.id },
    include: { category: true, staffServices: { include: { staff: true } } },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  })
  const categories = await db.serviceCategory.findMany({
    where: { organizationId: org.id },
    orderBy: { sortOrder: "asc" },
  })

  return (
    <PageContainer>
      <PageHeader
        title="Services"
        description={`${services.length} service${services.length === 1 ? "" : "s"} · ${categories.length} categor${categories.length === 1 ? "y" : "ies"}`}
        actions={
          <Button asChild>
            <Link href="/services/new"><Plus className="w-4 h-4 mr-2" />New service</Link>
          </Button>
        }
      />
      <ServicesTable services={services} categories={categories} currency={org.currency} />
    </PageContainer>
  )
}
