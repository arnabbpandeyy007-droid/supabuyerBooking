import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog } from "@/lib/tenant"

const schema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  notes: z.string().optional(),
  marketingOptIn: z.boolean(),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { user, org } = await requireOrg()
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const existing = await db.customer.findUnique({ where: { organizationId_email: { organizationId: org.id, email: parsed.data.email.toLowerCase() } } })
  if (existing) return NextResponse.json({ error: "A customer with this email already exists" }, { status: 409 })

  const customer = await db.customer.create({
    data: {
      organizationId: org.id,
      email: parsed.data.email.toLowerCase(),
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: parsed.data.phone,
      notes: parsed.data.notes,
      marketingOptIn: parsed.data.marketingOptIn,
    },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "customer.create",
    targetType: "customer",
    targetId: customer.id,
    afterData: { name: `${customer.firstName} ${customer.lastName}`, email: customer.email },
  })

  return NextResponse.json({ ok: true, id: customer.id })
}
