import { notFound } from "next/navigation"
import { db } from "@/lib/db"
import { BookingWizard } from "@/components/booking/booking-wizard"

export default async function PublicBookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const org = await db.organization.findUnique({
    where: { slug },
    include: {
      locations: { where: { isActive: true } },
      settings: true,
    },
  })
  if (!org) notFound()

  const services = await db.service.findMany({
    where: { organizationId: org.id, isActive: true, isOnline: true },
    include: { category: true },
    orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
  })

  const staff = await db.staffProfile.findMany({
    where: { organizationId: org.id, isActive: true },
    include: { services: true },
  })

  if (services.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-semibold mb-2">{org.name}</h1>
          <p className="text-muted-foreground">
            Online booking is not yet available. Please check back soon or contact the business directly.
          </p>
        </div>
      </div>
    )
  }

  return (
    <BookingWizard
      organization={org}
      services={services.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        durationMin: s.durationMin,
        price: s.price,
        color: s.color,
        categoryName: s.category?.name ?? "General",
      }))}
      staff={staff.map((s) => ({
        id: s.id,
        name: s.name,
        bio: s.bio,
        color: s.color,
        serviceIds: s.services.map((x) => x.serviceId),
      }))}
    />
  )
}
