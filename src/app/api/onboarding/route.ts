import { NextResponse } from "next/server"
import { z } from "zod"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { ensureRolesSeeded } from "@/lib/seed-roles"
import { writeAuditLog } from "@/lib/tenant"

const schema = z.object({
  orgName: z.string().min(2).max(80),
  slug: z.string().min(2).max(40).regex(/^[a-z0-9-]+$/),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })
  }
  const { orgName, slug } = parsed.data

  const slugTaken = await db.organization.findUnique({ where: { slug } })
  if (slugTaken) {
    return NextResponse.json({ error: "This slug is already taken" }, { status: 409 })
  }

  await ensureRolesSeeded()

  const ownerRole = await db.role.findUnique({ where: { name: "owner" } })
  if (!ownerRole) return NextResponse.json({ error: "Owner role missing" }, { status: 500 })

  const org = await db.organization.create({
    data: {
      name: orgName,
      slug,
      locations: { create: [{ name: "Main Location", timezone: "UTC" }] },
      categories: { create: [{ name: "General", sortOrder: 0 }] },
      memberships: {
        create: {
          userId: session.user.id,
          roleId: ownerRole.id,
        },
      },
      settings: {
        create: {},
      },
    },
  })

  await db.userPreferences.upsert({
    where: { userId: session.user.id },
    update: { activeOrgId: org.id },
    create: { userId: session.user.id, activeOrgId: org.id },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: session.user.id,
    actorEmail: session.user.email ?? undefined,
    action: "organization.create",
    targetType: "organization",
    targetId: org.id,
    afterData: { name: org.name, slug: org.slug },
  })

  return NextResponse.json({ ok: true, orgId: org.id })
}
