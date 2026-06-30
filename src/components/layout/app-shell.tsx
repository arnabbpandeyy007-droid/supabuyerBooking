"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { signOut } from "next-auth/react"
import { useTheme } from "next-themes"
import { useState } from "react"
import {
  Calendar,
  LayoutDashboard,
  Users,
  Scissors,
  ClipboardList,
  Settings,
  BarChart3,
  ShieldAlert,
  Moon,
  Sun,
  Menu,
  X,
  LogOut,
  Building2,
  ChevronDown,
  ExternalLink,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import type { RoleName } from "@/lib/tenant"

type NavItem = {
  href: string
  label: string
  icon: typeof Calendar
  roles: RoleName[]
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "admin", "staff"] },
  { href: "/calendar", label: "Calendar", icon: Calendar, roles: ["owner", "admin", "staff"] },
  { href: "/appointments", label: "Appointments", icon: ClipboardList, roles: ["owner", "admin", "staff"] },
  { href: "/customers", label: "Customers", icon: Users, roles: ["owner", "admin", "staff"] },
  { href: "/staff", label: "Staff", icon: Scissors, roles: ["owner", "admin"] },
  { href: "/services", label: "Services", icon: Scissors, roles: ["owner", "admin"] },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["owner", "admin"] },
  { href: "/audit-log", label: "Audit Log", icon: ShieldAlert, roles: ["owner", "admin"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["owner", "admin"] },
]

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Toggle theme"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  )
}

function NavList({ role, onNavigate }: { role: RoleName; onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav className="flex flex-col gap-1 px-3 py-2">
      {NAV.filter((item) => item.roles.includes(role)).map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/")
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

function UserMenu({
  user,
  org,
  role,
}: {
  user: { name?: string | null; email: string }
  org: { name: string; slug: string }
  role: RoleName
}) {
  const router = useRouter()
  const initials = (user.name ?? user.email)
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-9 px-2 gap-2">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden sm:inline text-sm font-medium max-w-[120px] truncate">{user.name ?? user.email}</span>
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Signed in as</DropdownMenuLabel>
        <DropdownMenuLabel className="font-normal">{user.email}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs text-muted-foreground">Organization</DropdownMenuLabel>
        <DropdownMenuItem className="flex items-center gap-2">
          <Building2 className="h-3 w-3" />
          <span className="truncate">{org.name}</span>
          <Badge variant="secondary" className="ml-auto text-[10px] capitalize">{role}</Badge>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/book/${org.slug}`} target="_blank" className="flex items-center gap-2">
            <ExternalLink className="h-3 w-3" />
            View public booking page
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onClick={async () => {
            await signOut({ redirect: false })
            toast.success("Signed out")
            router.push("/auth/signin")
            router.refresh()
          }}
        >
          <LogOut className="h-3 w-3 mr-2" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function AppShell({
  user,
  org,
  role,
  children,
}: {
  user: { id: string; name?: string | null; email: string }
  org: { id: string; name: string; slug: string }
  role: RoleName
  children: React.ReactNode
}) {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Topbar */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 items-center gap-2 px-4">
          {/* Mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="flex h-14 items-center gap-2 border-b px-4">
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="font-semibold text-sm truncate">{org.name}</span>
                <Button variant="ghost" size="icon" className="ml-auto md:hidden" onClick={() => setMobileOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <NavList role={role} onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          {/* Desktop brand */}
          <div className="hidden md:flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Calendar className="w-4 h-4 text-primary-foreground" />
            </div>
            <span className="font-semibold text-sm truncate max-w-[180px]">{org.name}</span>
          </div>

          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <UserMenu user={user} org={org} role={role} />
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop sidebar */}
        <aside className="hidden md:flex w-60 shrink-0 flex-col border-r bg-card/30">
          <NavList role={role} />
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0">
          {children}
        </main>
      </div>
    </div>
  )
}
