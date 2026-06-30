import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageHeader, PageContainer } from "@/components/ui-utils/page"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SettingsForm } from "@/components/settings/settings-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { CalendarOff, ArrowRight } from "lucide-react"
import { format, isToday, isFuture } from "date-fns"

export default async function SettingsPage() {
  const { org, role } = await requireOrg()

  const [settings, locations, blackouts] = await Promise.all([
    db.businessSettings.findUnique({ where: { organizationId: org.id } }),
    db.location.findMany({ where: { organizationId: org.id } }),
    db.blackoutDate.findMany({
      where: { organizationId: org.id, endDate: { gte: new Date() } },
      orderBy: { startDate: "asc" },
      take: 5,
    }),
  ])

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

        <div className="space-y-4">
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

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarOff className="w-4 h-4" />
                Blackout dates
              </CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/settings/blackout-dates">Manage <ArrowRight className="w-3 h-3 ml-1" /></Link>
              </Button>
            </CardHeader>
            <CardContent className="text-sm">
              {blackouts.length === 0 ? (
                <p className="text-muted-foreground text-xs">No upcoming closures. Click "Manage" to add holidays or training days.</p>
              ) : (
                <ul className="space-y-1.5">
                  {blackouts.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2">
                      <span className="truncate">{b.title}</span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(b.startDate, "MMM d")}
                        {format(b.startDate, "MMM d") !== format(b.endDate, "MMM d") ? ` – ${format(b.endDate, "MMM d")}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageContainer>
  )
}
