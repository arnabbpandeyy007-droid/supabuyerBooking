import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { AuditLogTable } from "@/components/audit-log/audit-log-table"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; actor?: string }>
}) {
  const { org, role } = await requireOrg()
  if (role === "staff") {
    return (
      <PageContainer>
        <PageHeader title="Audit Log" description="Access restricted to owners and admins." />
      </PageContainer>
    )
  }

  const { action, actor } = await searchParams
  const logs = await db.auditLog.findMany({
    where: {
      organizationId: org.id,
      ...(action ? { action: { contains: action } } : {}),
      ...(actor ? { actorEmail: { contains: actor } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  })

  return (
    <PageContainer>
      <PageHeader title="Audit Log" description={`${logs.length} entr${logs.length === 1 ? "y" : "ies"}`} />
      <AuditLogTable logs={logs} currentAction={action} currentActor={actor} />
    </PageContainer>
  )
}
