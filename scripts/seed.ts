/**
 * Seed script — creates a demo organization with realistic data.
 *
 * Run with: `bun run scripts/seed.ts`
 *
 * Creates:
 *   - Demo user (owner@demo.com / password123)
 *   - Acme Beauty Studio org
 *   - 2 locations, 3 service categories, 6 services
 *   - 4 staff members with working hours + assigned services
 *   - 12 customers
 *   - ~30 appointments spread across the next 14 days
 *   - Business settings, audit log entry
 *
 * Idempotent: if the demo org exists, it skips creation.
 */

import { PrismaClient } from "@prisma/client"
import bcrypt from "bcryptjs"
import { addDays, addHours, setHours, startOfDay } from "date-fns"

const db = new PrismaClient()

const DEMO_EMAIL = "owner@demo.com"
const DEMO_PASSWORD = "password123"
const DEMO_ORG_SLUG = "acme-beauty"

const PERMISSIONS = [
  "can_view_dashboard",
  "can_manage_staff",
  "can_manage_services",
  "can_manage_customers",
  "can_manage_appointments",
  "can_manage_billing",
  "can_manage_reports",
  "can_manage_settings",
  "can_view_audit_log",
] as const

const ROLE_PERMISSIONS = {
  owner: [...PERMISSIONS],
  admin: PERMISSIONS.filter((p) => p !== "can_view_audit_log"),
  staff: ["can_view_dashboard", "can_manage_customers", "can_manage_appointments"],
}

async function seedRoles() {
  for (const code of PERMISSIONS) {
    await db.permission.upsert({ where: { code }, update: {}, create: { code, description: code } })
  }
  for (const name of Object.keys(ROLE_PERMISSIONS)) {
    await db.role.upsert({ where: { name }, update: {}, create: { name, description: `${name} role` } })
  }
  for (const [roleName, perms] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await db.role.findUnique({ where: { name: roleName } })
    if (!role) continue
    for (const code of perms) {
      const perm = await db.permission.findUnique({ where: { code } })
      if (!perm) continue
      await db.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      })
    }
  }
}

async function main() {
  console.log("🌱 Seeding roles + permissions…")
  await seedRoles()

  // Demo user
  console.log("👤 Upserting demo user…")
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)
  const user = await db.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: { email: DEMO_EMAIL, name: "Sarah Owner", passwordHash },
  })

  // Demo org
  console.log("🏢 Upserting demo org…")
  const existingOrg = await db.organization.findUnique({ where: { slug: DEMO_ORG_SLUG } })
  if (existingOrg) {
    console.log("✓ Demo org already exists — skipping seed.")
    return
  }

  const ownerRole = await db.role.findUnique({ where: { name: "owner" } })
  const org = await db.organization.create({
    data: {
      name: "Acme Beauty Studio",
      slug: DEMO_ORG_SLUG,
      primaryColor: "#be185d",
      currency: "INR",
      timezone: "America/New_York",
      memberships: { create: { userId: user.id, roleId: ownerRole!.id } },
      settings: { create: { reminderLeadHours: "24,2" } },
    },
  })

  await db.userPreferences.upsert({
    where: { userId: user.id },
    update: { activeOrgId: org.id },
    create: { userId: user.id, activeOrgId: org.id, theme: "light" },
  })

  // Locations
  console.log("📍 Creating locations…")
  const [mainLoc, downtownLoc] = await Promise.all([
    db.location.create({ data: { organizationId: org.id, name: "Main Street", address: "123 Main St", city: "Springfield", timezone: "America/New_York" } }),
    db.location.create({ data: { organizationId: org.id, name: "Downtown", address: "456 Center Ave", city: "Springfield", timezone: "America/New_York" } }),
  ])

  // Categories
  console.log("📂 Creating service categories…")
  const [hairCat, skinCat, nailsCat] = await Promise.all([
    db.serviceCategory.create({ data: { organizationId: org.id, name: "Hair", sortOrder: 1 } }),
    db.serviceCategory.create({ data: { organizationId: org.id, name: "Skin", sortOrder: 2 } }),
    db.serviceCategory.create({ data: { organizationId: org.id, name: "Nails", sortOrder: 3 } }),
  ])

  // Services
  console.log("✂️ Creating services…")
  const services = await Promise.all([
    db.service.create({ data: { organizationId: org.id, categoryId: hairCat.id, name: "Haircut & Style", description: "Wash, cut, and style", durationMin: 60, price: 499, color: "#3b82f6", bufferAfterMin: 10 } }),
    db.service.create({ data: { organizationId: org.id, categoryId: hairCat.id, name: "Color & Highlights", description: "Full color service", durationMin: 120, price: 1499, color: "#8b5cf6", bufferAfterMin: 15 } }),
    db.service.create({ data: { organizationId: org.id, categoryId: hairCat.id, name: "Beard Trim", description: "Beard shaping and trim", durationMin: 30, price: 199, color: "#06b6d4" } }),
    db.service.create({ data: { organizationId: org.id, categoryId: skinCat.id, name: "Facial Treatment", description: "Deep cleansing facial", durationMin: 75, price: 799, color: "#10b981", bufferAfterMin: 15 } }),
    db.service.create({ data: { organizationId: org.id, categoryId: skinCat.id, name: "Microdermabrasion", description: "Skin resurfacing treatment", durationMin: 60, price: 999, color: "#84cc16" } }),
    db.service.create({ data: { organizationId: org.id, categoryId: nailsCat.id, name: "Manicure", description: "Classic manicure", durationMin: 45, price: 299, color: "#ec4899" } }),
    db.service.create({ data: { organizationId: org.id, categoryId: nailsCat.id, name: "Pedicure Spa", description: "Luxury spa pedicure", durationMin: 60, price: 449, color: "#f59e0b" } }),
  ])

  // Staff
  console.log("👥 Creating staff…")
  const staffData = [
    { name: "Emma Johnson", color: "#3b82f6", serviceIdx: [0, 1], bio: "Senior stylist with 10 years experience." },
    { name: "Marcus Chen", color: "#10b981", serviceIdx: [0, 2, 3], bio: "Master barber and skin therapist." },
    { name: "Olivia Park", color: "#ec4899", serviceIdx: [3, 4, 5, 6], bio: "Licensed esthetician and nail tech." },
    { name: "David Kim", color: "#f59e0b", serviceIdx: [0, 2], bio: "Barber specializing in men's cuts." },
  ]
  const staff = await Promise.all(staffData.map((s, i) =>
    db.staffProfile.create({
      data: {
        organizationId: org.id,
        locationId: i % 2 === 0 ? mainLoc.id : downtownLoc.id,
        name: s.name,
        email: s.name.toLowerCase().replace(/ /g, ".") + "@acme-beauty.com",
        color: s.color,
        bio: s.bio,
        services: { create: s.serviceIdx.map((idx) => ({ serviceId: services[idx].id })) },
        workingHours: {
          create: [
            { organizationId: org.id, dayOfWeek: 1, startTime: "09:00", endTime: "17:00" },
            { organizationId: org.id, dayOfWeek: 2, startTime: "09:00", endTime: "17:00" },
            { organizationId: org.id, dayOfWeek: 3, startTime: "09:00", endTime: "17:00" },
            { organizationId: org.id, dayOfWeek: 4, startTime: "09:00", endTime: "17:00" },
            { organizationId: org.id, dayOfWeek: 5, startTime: "09:00", endTime: "17:00" },
            { organizationId: org.id, dayOfWeek: 6, startTime: "10:00", endTime: "15:00" },
          ],
        },
      },
    })
  ))

  // Customers
  console.log("👥 Creating customers…")
  const customerNames = [
    ["Alice", "Williams", "alice.williams@example.com", "+15551234567"],
    ["Bob", "Martinez", "bob.m@example.com", "+15552345678"],
    ["Carol", "Nguyen", "carol.n@example.com", "+15553456789"],
    ["Daniel", "Brown", "daniel.b@example.com", "+15554567890"],
    ["Eva", "Garcia", "eva.g@example.com", null],
    ["Frank", "Lee", "frank.lee@example.com", "+15556789012"],
    ["Grace", "Patel", "grace.p@example.com", "+15557890123"],
    ["Henry", "Wilson", "henry.w@example.com", null],
    ["Iris", "Tanaka", "iris.t@example.com", "+15558901234"],
    ["Jack", "Anderson", "jack.a@example.com", null],
    ["Karen", "O'Brien", "karen.o@example.com", "+15559012345"],
    ["Liam", "Schmidt", "liam.s@example.com", "+15550123456"],
  ]
  const customers = await Promise.all(customerNames.map(([firstName, lastName, email, phone]) =>
    db.customer.create({
      data: { organizationId: org.id, firstName: firstName as string, lastName: lastName as string, email: email as string, phone: phone as string | null },
    })
  ))

  // Appointments — mix of past (completed/no_show) and future (confirmed/pending)
  console.log("📅 Creating appointments…")
  const now = new Date()
  let created = 0
  for (let dayOffset = -7; dayOffset <= 14; dayOffset++) {
    const day = startOfDay(addDays(now, dayOffset))
    // 2-4 appts per day, between 9am and 4pm
    const apptCount = 2 + Math.floor(Math.random() * 3)
    for (let i = 0; i < apptCount; i++) {
      const hour = 9 + Math.floor(Math.random() * 8)
      const start = setHours(day, hour)
      const service = services[Math.floor(Math.random() * services.length)]
      const staffEligible = staff.filter((s) => services.some((sv) => sv.id === service.id))
      const staffMember = staffEligible[Math.floor(Math.random() * staffEligible.length)] ?? staff[0]
      const customer = customers[Math.floor(Math.random() * customers.length)]
      const end = addHours(start, service.durationMin / 60)

      let status: string
      if (dayOffset < 0) {
        status = Math.random() < 0.85 ? "completed" : "no_show"
      } else if (dayOffset === 0) {
        status = Math.random() < 0.5 ? "completed" : "confirmed"
      } else {
        status = Math.random() < 0.7 ? "confirmed" : "pending"
      }

      await db.appointment.create({
        data: {
          organizationId: org.id,
          serviceId: service.id,
          staffId: staffMember.id,
          customerId: customer.id,
          locationId: staffMember.locationId,
          startTime: start,
          endTime: end,
          status,
          source: Math.random() < 0.7 ? "online" : "staff_created",
          price: service.price,
        },
      })
      created++
    }
  }

  // Audit log
  console.log("📝 Creating initial audit log…")
  await db.auditLog.create({
    data: {
      organizationId: org.id,
      actorId: user.id,
      actorEmail: user.email,
      action: "organization.create",
      targetType: "organization",
      targetId: org.id,
      afterData: JSON.stringify({ name: org.name, slug: org.slug }),
    },
  })

  console.log(`✅ Seed complete! Created ${created} appointments.`)
  console.log(`\n📋 Login credentials:`)
  console.log(`   Email: ${DEMO_EMAIL}`)
  console.log(`   Password: ${DEMO_PASSWORD}`)
  console.log(`   Public booking URL: /book/${DEMO_ORG_SLUG}`)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
