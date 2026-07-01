import { redirect } from "next/navigation"
import { getCurrentUser, getActiveOrg } from "@/lib/tenant"
import { OnboardingForm } from "./onboarding-form"

export default async function OnboardingPage() {
  const user = await getCurrentUser()
  if (!user) redirect("/auth/signin")
  const org = await getActiveOrg(user.id)
  if (org) redirect("/dashboard")
  return <OnboardingForm userName={user.name ?? user.email} />
}
