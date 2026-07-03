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
  searchParams: Promise<{ action?: string; actor?: string; page?: string }>
}) {
  const { org, role } = await requireOrg()
  if (role === "staff") {
    return (
      <PageContainer>
        <PageHeader title="Audit Log" description="Access restricted to owners and admins." />
      </PageContainer>
    )
  }

  const sp = await searchParams
  const page = sp.page ? parseInt(sp.page, 10) : 1
  const currentPage = isNaN(page) || page < 1 ? 1 : page
  const pageSize = 50

  const whereClause = {
    organizationId: org.id,
    ...(sp.action ? { action: { contains: sp.action } } : {}),
    ...(sp.actor ? { actorEmail: { contains: sp.actor } } : {}),
  }

  const [totalEntries, logs] = await Promise.all([
    db.auditLog.count({ where: whereClause }),
    db.auditLog.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    }),
  ])

  const totalPages = Math.max(1, Math.ceil(totalEntries / pageSize))

  return (
    <PageContainer>
      <PageHeader title="Audit Log" description={`${totalEntries} entries total`} />
      <AuditLogTable
        logs={logs}
        currentAction={sp.action}
        currentActor={sp.actor}
        currentPage={currentPage}
        totalPages={totalPages}
        totalEntries={totalEntries}
      />
    </PageContainer>
  )
}
