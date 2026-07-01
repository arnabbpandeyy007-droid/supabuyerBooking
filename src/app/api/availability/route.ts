import { NextResponse } from "next/server"
import { z } from "zod"
import { getAvailableSlots } from "@/lib/availability"
import { db } from "@/lib/db"
import { auth } from "@/lib/auth"
import { getActiveOrg } from "@/lib/tenant"

const schema = z.object({
  slug: z.string().optional(),
  organizationId: z.string().optional(),
  serviceId: z.string(),
  staffId: z.string().optional(),
  date: z.string().refine((v) => !isNaN(Date.parse(v)), "Invalid date"),
})

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })
  }

  let orgId: string | undefined
  if (parsed.data.slug) {
    const org = await db.organization.findUnique({ where: { slug: parsed.data.slug } })
    if (!org) return NextResponse.json({ error: "Organization not found" }, { status: 404 })
    orgId = org.id
  } else if (parsed.data.organizationId) {
    // Staff-side request — verify session + membership
    const session = await auth()
    if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const org = await getActiveOrg(session.user.id)
    if (!org || org.id !== parsed.data.organizationId) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    orgId = org.id
  } else {
    return NextResponse.json({ error: "Must provide slug or organizationId" }, { status: 400 })
  }

  const date = new Date(parsed.data.date)
  const slots = await getAvailableSlots({
    organizationId: orgId,
    serviceId: parsed.data.serviceId,
    staffId: parsed.data.staffId,
    date,
  })

  return NextResponse.json({ slots })
}
