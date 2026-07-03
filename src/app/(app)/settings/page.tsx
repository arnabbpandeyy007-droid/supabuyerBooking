import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { GeneralSettings } from "@/components/settings/sections/general-settings"
import { SettingsNav } from "@/components/settings/settings-nav"

export default async function SettingsPage() {
  const { org } = await requireOrg()
  const settings = await db.businessSettings.findUnique({ where: { organizationId: org.id } })

  const initialData = {
    orgName: org.name,
    logoUrl: org.logoUrl ?? "",
    timezone: org.timezone,
    currency: org.currency,
    dateFormat: org.dateFormat,
    timeFormat: org.timeFormat,
    language: org.language,
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col md:flex-row">
      <SettingsNav activeSection="general" />
      <div className="min-w-0 flex-1 overflow-y-auto scrollbar-premium">
        <GeneralSettings initialData={initialData} />
      </div>
    </div>
  )
}
