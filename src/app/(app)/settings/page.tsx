import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SettingsForm } from "@/components/settings/settings-form"
import { Badge } from "@/components/ui/badge"

export default async function SettingsPage() {
  const { org, role } = await requireOrg()

  const settings = await db.businessSettings.findUnique({ where: { organizationId: org.id } })
  const locations = await db.location.findMany({ where: { organizationId: org.id } })

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        description={`${org.name} · ${org.slug}`}
        actions={<Badge variant="outline" className="capitalize">{role}</Badge>}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Business rules</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingsForm organizationId={org.id} settings={settings} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Public booking page</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs text-muted-foreground mb-1">URL</p>
              <code className="text-xs bg-muted px-2 py-1 rounded">/book/{org.slug}</code>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Locations</p>
              <p>{locations.length} location{locations.length === 1 ? "" : "s"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Currency</p>
              <p>{org.currency}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground mb-1">Timezone</p>
              <p>{org.timezone}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  )
}
