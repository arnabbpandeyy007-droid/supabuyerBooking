import { NextResponse } from "next/server"
import { z } from "zod"
import { auth } from "@/lib/auth"
import { db } from "@/lib/db"
import { requireOrg, writeAuditLog, ROLE_PERMISSIONS } from "@/lib/tenant"

const schema = z.object({
  organizationId: z.string(),
  name: z.string().min(1),
  description: z.string().optional(),
  categoryId: z.string().optional(),
  durationMin: z.number().int().min(5),
  bufferBeforeMin: z.number().int().min(0),
  bufferAfterMin: z.number().int().min(0),
  price: z.number().min(0),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isActive: z.boolean(),
  isOnline: z.boolean(),
})

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const body = await req.json().catch(() => null)
  const parsed = schema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", issues: parsed.error.issues }, { status: 400 })

  const { user, org, role } = await requireOrg()
  if (org.id !== parsed.data.organizationId) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  if (!ROLE_PERMISSIONS[role].includes("can_manage_services")) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

  const svc = await db.service.create({
    data: {
      organizationId: org.id,
      name: parsed.data.name,
      description: parsed.data.description,
      categoryId: parsed.data.categoryId || null,
      durationMin: parsed.data.durationMin,
      bufferBeforeMin: parsed.data.bufferBeforeMin,
      bufferAfterMin: parsed.data.bufferAfterMin,
      price: parsed.data.price,
      color: parsed.data.color,
      isActive: parsed.data.isActive,
      isOnline: parsed.data.isOnline,
    },
  })

  await writeAuditLog({
    organizationId: org.id,
    actorId: user.id,
    actorEmail: user.email,
    action: "service.create",
    targetType: "service",
    targetId: svc.id,
    afterData: { name: svc.name, price: svc.price },
  })

  return NextResponse.json({ ok: true, id: svc.id })
}
