"use client"

import { useState, useMemo } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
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
  { id: "appointments", label: "Appointment Rules", icon: Calendar, description: "Buffer, slot duration, cancellation", status: "active" },
  { id: "booking", label: "Online Booking", icon: Globe, description: "Public page, approval, limits", status: "active" },
  { id: "appearance", label: "Appearance", icon: Palette, description: "Theme, brand colors", status: "active" },
  { id: "notifications", label: "Notifications", icon: Bell, description: "Email, SMS, WhatsApp", status: "coming-soon" },
  { id: "payments", label: "Payment Gateway", icon: CreditCard, description: "Stripe, PayPal, Razorpay", status: "coming-soon" },
  { id: "coupons", label: "Coupons & Discounts", icon: Tag, description: "Promo codes, discount rules", status: "coming-soon" },
  { id: "integrations", label: "Integrations", icon: Code, description: "Google Calendar, Zoom, webhooks", status: "coming-soon" },
  { id: "security", label: "Security", icon: Shield, description: "2FA, password policy, sessions", status: "coming-soon" },
  { id: "reports", label: "Reports Preferences", icon: BarChart3, description: "Default ranges, exports", status: "coming-soon" },
  { id: "backup", label: "Backup & Restore", icon: Database, description: "Export, import, data backup", status: "coming-soon" },
  { id: "audit", label: "Audit Logs", icon: FileText, description: "Activity history", status: "active" },
]

export function SettingsNav({ activeSection }: { activeSection: string }) {
  const pathname = usePathname()
  const [search, setSearch] = useState("")

  const filtered = useMemo(() => {
    if (!search) return SECTIONS
    const q = search.toLowerCase()
    return SECTIONS.filter(s =>
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q)
    )
  }, [search])

  const activeCount = SECTIONS.filter(s => s.status === "active").length

  return (
    <div className="w-64 shrink-0 hidden md:flex flex-col border-r bg-card/30 h-[calc(100vh-3.5rem)] sticky top-14">
      {/* Search */}
      <div className="p-3 border-b">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search settings..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm bg-background"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Nav list */}
      <nav className="flex-1 overflow-y-auto scrollbar-premium py-2">
        {filtered.map((s) => {
          const active = activeSection === s.id
          const Icon = s.icon
          return (
            <Link
              key={s.id}
              href={s.status === "coming-soon" ? "#" : `/settings/${s.id === "general" ? "" : s.id === "audit" ? "../audit-log" : s.id}`}
              className={cn(
                "flex items-start gap-2.5 px-3 py-2 mx-1.5 rounded-lg text-sm transition-all group",
                active ? "bg-primary text-primary-foreground shadow-premium" : "hover:bg-muted/60",
                s.status === "coming-soon" && "opacity-50 cursor-not-allowed",
              )}
              onClick={(e) => s.status === "coming-soon" && e.preventDefault()}
            >
              <Icon className={cn("w-4 h-4 shrink-0 mt-0.5", active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-medium truncate">{s.label}</span>
                  {s.status === "coming-soon" && (
                    <span className="text-[9px] px-1 py-0 rounded bg-muted text-muted-foreground uppercase">Soon</span>
                  )}
                </div>
                <p className={cn("text-[11px] truncate", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {s.description}
                </p>
              </div>
            </Link>
          )
        })}
        {filtered.length === 0 && (
          <p className="text-center text-xs text-muted-foreground py-8">No settings match "{search}"</p>
        )}
      </nav>

      <div className="p-3 border-t text-[10px] text-muted-foreground">
        {activeCount} of {SECTIONS.length} sections available
      </div>
    </div>
  )
}
