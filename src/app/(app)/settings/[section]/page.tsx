import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { notFound, redirect } from "next/navigation"
import { GeneralSettings } from "@/components/settings/sections/general-settings"
import { BusinessProfileSettings } from "@/components/settings/sections/business-profile-settings"
import { LocationsSettings } from "@/components/settings/sections/locations-settings"
import { WorkingHoursSettings } from "@/components/settings/sections/working-hours-settings"
import { AppointmentRulesSettings } from "@/components/settings/sections/appointment-rules-settings"
import { OnlineBookingSettings } from "@/components/settings/sections/online-booking-settings"
import { AppearanceSettings } from "@/components/settings/sections/appearance-settings"
import { SettingsNav } from "@/components/settings/settings-nav"

const VALID_SECTIONS = ["general", "profile", "locations", "hours", "appointments", "booking", "appearance"]

export default async function SettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!VALID_SECTIONS.includes(section)) notFound()

  const { org, role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  const [settings, locations, staff] = await Promise.all([
    db.businessSettings.findUnique({ where: { organizationId: org.id } }),
    db.location.findMany({ where: { organizationId: org.id }, orderBy: { name: "asc" } }),
    db.staffProfile.findMany({
      where: { organizationId: org.id },
      include: { workingHours: true },
      orderBy: { name: "asc" },
    }),
  ])

  const s: any = settings ?? {}
  const orgData = {
    orgName: org.name,
    logoUrl: org.logoUrl ?? "",
    timezone: org.timezone,
    currency: org.currency,
    dateFormat: org.dateFormat,
    timeFormat: org.timeFormat,
    language: org.language,
    brandColor: s.brandColor ?? org.primaryColor,
    theme: s.theme ?? "system",
  }

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col md:flex-row">
      <SettingsNav activeSection={section} />
      <div className="min-w-0 flex-1 overflow-y-auto scrollbar-premium">
        {section === "general" && <GeneralSettings initialData={orgData} />}
        {section === "profile" && (
          <BusinessProfileSettings
            initialData={{
              taxId: s.taxId ?? "",
              address: s.address ?? "",
              city: s.city ?? "",
              state: s.state ?? "",
              postalCode: s.postalCode ?? "",
              country: s.country ?? "",
              phone: s.phone ?? "",
              email: s.email ?? "",
              website: s.website ?? "",
              facebook: s.facebook ?? "",
              instagram: s.instagram ?? "",
              twitter: s.twitter ?? "",
              linkedin: s.linkedin ?? "",
            }}
          />
        )}
        {section === "locations" && (
          <LocationsSettings
            locations={locations.map((l) => ({
              id: l.id,
              name: l.name,
              address: l.address,
              city: l.city,
              phone: l.phone,
              timezone: l.timezone,
              isActive: l.isActive,
            }))}
            organizationId={org.id}
          />
        )}
        {section === "hours" && (
          <WorkingHoursSettings
            staff={staff.map((sp) => ({
              id: sp.id,
              name: sp.name,
              color: sp.color,
              workingHours: sp.workingHours.map((w) => ({
                id: w.id,
                dayOfWeek: w.dayOfWeek,
                startTime: w.startTime,
                endTime: w.endTime,
                isWorking: w.isWorking,
              })),
            }))}
          />
        )}
        {section === "appointments" && (
          <AppointmentRulesSettings
            initialData={{
              bookingLeadTimeMin: s.bookingLeadTimeMin ?? 0,
              bookingMaxAdvanceDays: s.bookingMaxAdvanceDays ?? 60,
              cancellationPolicyHours: s.cancellationPolicyHours ?? 24,
              bufferBetweenApptsMin: s.bufferBetweenApptsMin ?? 0,
              slotDurationMin: s.slotDurationMin ?? 30,
              requireDeposit: s.requireDeposit ?? false,
              depositAmount: s.depositAmount ?? 0,
              depositType: s.depositType ?? "fixed",
              allowCustomerCancel: s.allowCustomerCancel ?? true,
              allowCustomerReschedule: s.allowCustomerReschedule ?? true,
              reminderLeadHours: s.reminderLeadHours ?? "24,2",
            }}
          />
        )}
        {section === "booking" && (
          <OnlineBookingSettings
            initialData={{
              publicBookingEnabled: s.publicBookingEnabled ?? true,
              requireApproval: s.requireApproval ?? false,
              maxBookingsPerDay: s.maxBookingsPerDay ?? 0,
              bookingPageTitle: s.bookingPageTitle ?? "",
              bookingPageDescription: s.bookingPageDescription ?? "",
            }}
          />
        )}
        {section === "appearance" && (
          <AppearanceSettings
            initialData={{
              brandColor: s.brandColor ?? org.primaryColor,
              theme: s.theme ?? "system",
            }}
          />
        )}
      </div>
    </div>
  )
}
