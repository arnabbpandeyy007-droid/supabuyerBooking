import { redirect } from "next/navigation"
import { requireOrg } from "@/lib/tenant"
import { AppShell } from "@/components/layout/app-shell"

export default async function AuthedLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireOrg()
  return (
    <AppShell user={ctx.user} org={ctx.org} role={ctx.role}>
      {children}
    </AppShell>
  )
}
