import { requireOrg } from "@/lib/tenant"
import { db } from "@/lib/db"
import { PageContainer } from "@/components/ui-utils/page"
import { PremiumAppointmentWizard } from "@/components/appointments/premium-appointment-wizard"

export default async function NewAppointmentPage() {
  const { org } = await requireOrg()
  const [services, staff, customers] = await Promise.all([
    db.service.findMany({
      where: { organizationId: org.id, isActive: true },
      include: { category: true },
      orderBy: { name: "asc" },
    }),
    db.staffProfile.findMany({
      where: { organizationId: org.id, isActive: true },
      include: { services: true },
      orderBy: { name: "asc" },
    }),
    db.customer.findMany({
      where: { organizationId: org.id },
      orderBy: { lastName: "asc" },
    }),
  ])

  return (
    <PageContainer>
      <PremiumAppointmentWizard
        organizationId={org.id}
        services={services.map((s) => ({
          id: s.id,
          name: s.name,
          description: s.description,
          durationMin: s.durationMin,
          price: s.price,
          color: s.color,
          categoryName: s.category?.name,
        }))}
        staff={staff.map((s) => ({
          id: s.id,
          name: s.name,
          bio: s.bio,
          color: s.color,
          serviceIds: s.services.map((x) => x.serviceId),
        }))}
        customers={customers.map((c) => ({
          id: c.id,
          firstName: c.firstName,
          lastName: c.lastName,
          email: c.email,
          phone: c.phone,
        }))}
      />
    </PageContainer>
  )
}
