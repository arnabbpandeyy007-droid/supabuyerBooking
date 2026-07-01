import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { GeneralSettings } from "@/components/settings/sections/general-settings"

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

  return <GeneralSettings initialData={initialData} />
}
