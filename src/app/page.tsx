import Link from "next/link"
import { Calendar, Users, CreditCard, BarChart3, Shield, Zap, Globe, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { auth } from "@/lib/auth"
import { redirect } from "next/navigation"

export default async function Home() {
  const session = await auth()
  if (session?.user) redirect("/dashboard")

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Top nav */}
      <header className="border-b sticky top-0 z-40 bg-background/80 backdrop-blur">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Calendar className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-lg">SupaBuyer Bookings</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" asChild>
              <Link href="/auth/signin">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/auth/signup">Start free</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-16 md:py-24 text-center flex-1">
        <Badge variant="secondary" className="mb-6">Multi-tenant SaaS · v1.0</Badge>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight mb-6 max-w-3xl mx-auto">
          The booking platform your business actually needs
        </h1>
        <p className="text-lg md:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
          Service categories, staff scheduling, online bookings, payments, reminders, and analytics — all in one branded workspace.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-12">
          <Button size="lg" asChild>
            <Link href="/auth/signup">Create your organization</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/auth/signin">View demo dashboard</Link>
          </Button>
        </div>

        {/* Feature grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto mt-16 text-left">
          {[
            { icon: Calendar, title: "Smart Scheduling", desc: "Availability engine, recurring bookings, drag-and-drop reschedule, conflict-free." },
            { icon: Users, title: "Staff & Roles", desc: "Owner / Admin / Staff with granular permissions and per-staff working hours." },
            { icon: CreditCard, title: "Payments & Invoicing", desc: "Stripe deposits, refunds, coupons, and downloadable invoices." },
            { icon: BarChart3, title: "Power BI-style Dashboard", desc: "KPIs for bookings, revenue, utilization, no-show rate. Filter, export." },
            { icon: Zap, title: "Automated Reminders", desc: "Email, SMS, WhatsApp reminders — configurable timing per channel." },
            { icon: Globe, title: "Public Booking Page", desc: "Branded booking page for each organization. No login required for customers." },
            { icon: Shield, title: "Multi-Tenant Isolation", desc: "Every query scoped to its organization. Audit logs on every destructive action." },
            { icon: CheckCircle2, title: "Calendar & Video Sync", desc: "Google Calendar, Outlook, Zoom, Google Meet — bidirectional." },
          ].map((f) => (
            <Card key={f.title} className="border-border/60">
              <CardContent className="p-5">
                <f.icon className="w-6 h-6 text-primary mb-3" />
                <h3 className="font-semibold mb-1">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <footer className="border-t py-6 mt-auto">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          SupaBuyer Bookings · Multi-tenant appointment SaaS
        </div>
      </footer>
    </div>
  )
}
