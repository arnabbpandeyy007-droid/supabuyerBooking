import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { BlackoutManager } from "@/components/blackout-dates/blackout-manager"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"

export default async function BlackoutDatesPage() {
  const { org } = await requireOrg()
  const blackouts = await db.blackoutDate.findMany({
    where: { organizationId: org.id },
    orderBy: { startDate: "desc" },
  })
  const locations = await db.location.findMany({ where: { organizationId: org.id } })

  return (
    <PageContainer>
      <Button variant="ghost" size="sm" asChild className="mb-2">
        <Link href="/settings"><ArrowLeft className="w-4 h-4 mr-1" />Back to settings</Link>
      </Button>
      <PageHeader
        title="Blackout Dates"
        description="Business-level closures — holidays, training days, emergencies. Blocks all bookings during these dates."
      />
      <BlackoutManager blackouts={blackouts} locations={locations} />
    </PageContainer>
  )
}
