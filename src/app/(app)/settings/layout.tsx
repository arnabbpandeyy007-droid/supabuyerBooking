import { requireOrg } from "@/lib/tenant"
import { SettingsNav } from "@/components/settings/settings-nav"
import { redirect } from "next/navigation"

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  return children
}
