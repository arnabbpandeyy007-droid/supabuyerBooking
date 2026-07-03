"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Search, X, Settings, Building2, MapPin, Clock, Calendar, Globe, Palette, Shield, FileText, Bell, CreditCard, Tag, Code, BarChart3, Database } from "lucide-react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type Section = {
  id: string
  label: string
  icon: typeof Settings
  description: string
  status: "active" | "coming-soon"
}

const SECTIONS: Section[] = [
  { id: "general", label: "General", icon: Settings, description: "Business name, timezone, currency", status: "active" },
  { id: "profile", label: "Business Profile", icon: Building2, description: "Address, tax ID, contact, social", status: "active" },
  { id: "locations", label: "Branch & Locations", icon: MapPin, description: "Manage business locations", status: "active" },
  { id: "hours", label: "Working Hours & Holidays", icon: Clock, description: "Staff schedules, blackout dates", status: "active" },
  { id: "appointments", label: "Appointment Rules", icon: Calendar, description: "Buffer, slots, cancellation", status: "active" },
  { id: "booking", label: "Online Booking", icon: Globe, description: "Public page and approval rules", status: "active" },
  { id: "appearance", label: "Appearance", icon: Palette, description: "Theme and brand colors", status: "active" },
  { id: "notifications", label: "Notifications", icon: Bell, description: "Email, SMS, WhatsApp", status: "coming-soon" },
  { id: "payments", label: "Payment Gateway", icon: CreditCard, description: "Stripe, PayPal, Razorpay", status: "coming-soon" },
  { id: "coupons", label: "Coupons & Discounts", icon: Tag, description: "Promo codes and rules", status: "coming-soon" },
  { id: "integrations", label: "Integrations", icon: Code, description: "Calendar, video, webhooks", status: "coming-soon" },
  { id: "security", label: "Security", icon: Shield, description: "2FA, password policy, sessions", status: "coming-soon" },
  { id: "reports", label: "Reports Preferences", icon: BarChart3, description: "Default ranges and exports", status: "coming-soon" },
  { id: "backup", label: "Backup & Restore", icon: Database, description: "Export, import, data backup", status: "coming-soon" },
  { id: "audit", label: "Audit Logs", icon: FileText, description: "Activity history", status: "active" },
]

function hrefForSection(section: Section) {
  if (section.id === "audit") return "/audit-log"
  if (section.id === "general") return "/settings"
  return `/settings/${section.id}`
}

export function SettingsNav({ activeSection }: { activeSection: string }) {
  const [search, setSearch] = useState("")

  const filtered = useMemo(() => {
    if (!search) return SECTIONS
    const q = search.toLowerCase()
    return SECTIONS.filter((s) => s.label.toLowerCase().includes(q) || s.description.toLowerCase().includes(q))
  }, [search])

  const activeCount = SECTIONS.filter((s) => s.status === "active").length

  return (
    <>
      <div className="border-b bg-card/90 p-3 backdrop-blur md:hidden">
        <div className="relative mb-3">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search settings"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 text-sm"
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-premium">
          {filtered.map((s) => {
            const Icon = s.icon
            const active = activeSection === s.id
            return (
              <Link
                key={s.id}
                href={hrefForSection(s)}
                onClick={(e) => s.status === "coming-soon" && e.preventDefault()}
                className={cn(
                  "flex h-9 shrink-0 items-center gap-2 rounded-md border px-3 text-sm transition-premium",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:text-foreground",
                  s.status === "coming-soon" && "cursor-not-allowed opacity-50",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {s.label}
              </Link>
            )
          })}
        </div>
      </div>

      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-72 shrink-0 flex-col border-r bg-sidebar/80 backdrop-blur-xl md:flex">
        <div className="border-b p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search settings"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 bg-card/70 pl-8 text-sm"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2 scrollbar-premium">
          {filtered.map((s) => {
            const active = activeSection === s.id
            const Icon = s.icon
            return (
              <Link
                key={s.id}
                href={hrefForSection(s)}
                className={cn(
                  "group mx-2 flex items-start gap-3 rounded-lg px-3 py-2.5 text-sm transition-premium",
                  active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  s.status === "coming-soon" && "cursor-not-allowed opacity-50",
                )}
                onClick={(e) => s.status === "coming-soon" && e.preventDefault()}
              >
                <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium">{s.label}</span>
                    {s.status === "coming-soon" && (
                      <span className="rounded bg-muted px-1 py-0 text-[9px] uppercase text-muted-foreground">Soon</span>
                    )}
                  </div>
                  <p className={cn("truncate text-[11px]", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                    {s.description}
                  </p>
                </div>
              </Link>
            )
          })}
          {filtered.length === 0 && (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">No settings match "{search}"</p>
          )}
        </nav>

        <div className="border-t p-3 text-[11px] text-muted-foreground">
          {activeCount} of {SECTIONS.length} sections available
        </div>
      </aside>
    </>
  )
}
