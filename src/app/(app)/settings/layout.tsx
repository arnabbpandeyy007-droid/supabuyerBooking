import { requireOrg } from "@/lib/tenant"
import { SettingsNav } from "@/components/settings/settings-nav"
import { redirect } from "next/navigation"

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { role } = await requireOrg()
  if (role === "staff") redirect("/dashboard")

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      <SettingsNav activeSection="" />
      <div className="flex-1 min-w-0 overflow-y-auto scrollbar-premium">
        {children}
      </div>
    </div>
  )
}
