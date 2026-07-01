import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { StaffList } from "@/components/staff/staff-list"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Plus } from "lucide-react"
import { redirect } from "next/navigation"

export default async function StaffPage() {
  const { org, role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  const staff = await db.staffProfile.findMany({
    where: { organizationId: org.id },
    include: { services: { include: { service: true } }, location: true },
    orderBy: { createdAt: "asc" },
  })
  const services = await db.service.findMany({
    where: { organizationId: org.id, isActive: true },
    orderBy: { name: "asc" },
  })
  const locations = await db.location.findMany({ where: { organizationId: org.id } })

  return (
    <PageContainer>
      <PageHeader
        title="Staff"
        description={`${staff.length} team member${staff.length === 1 ? "" : "s"}`}
        actions={
          <Button asChild>
            <Link href="/staff/new"><Plus className="w-4 h-4 mr-2" />Add staff</Link>
          </Button>
        }
      />
      <StaffList staff={staff} services={services} locations={locations} />
    </PageContainer>
  )
}
