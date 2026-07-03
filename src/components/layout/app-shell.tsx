"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { signOut } from "next-auth/react"
import { useTheme } from "@/components/providers/theme-provider"
import { useEffect, useMemo, useState } from "react"
import {
  BarChart3,
  Building2,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Command,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Scissors,
  Search,
  Settings,
  ShieldAlert,
  Sparkles,
  Sun,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command"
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
  description: string
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["owner", "admin", "staff"], description: "Overview, KPIs, and activity" },
  { href: "/calendar", label: "Calendar", icon: Calendar, roles: ["owner", "admin", "staff"], description: "Schedule and resource planning" },
  { href: "/appointments", label: "Appointments", icon: ClipboardList, roles: ["owner", "admin", "staff"], description: "Bookings, status, and payments" },
  { href: "/customers", label: "Customers", icon: Users, roles: ["owner", "admin", "staff"], description: "Client records and history" },
  { href: "/staff", label: "Staff", icon: UserCog, roles: ["owner", "admin"], description: "Team members and assignments" },
  { href: "/services", label: "Services", icon: Scissors, roles: ["owner", "admin"], description: "Catalog, pricing, and availability" },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["owner", "admin"], description: "Revenue and operational analytics" },
  { href: "/audit-log", label: "Audit Log", icon: ShieldAlert, roles: ["owner", "admin"], description: "Operational history" },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["owner", "admin"], description: "Business rules and preferences" },
]

const CREATE_ACTIONS = [
  { href: "/appointments/new", label: "New appointment", icon: CalendarPlus, roles: ["owner", "admin", "staff"] as RoleName[] },
  { href: "/customers/new", label: "Add customer", icon: UserPlus, roles: ["owner", "admin", "staff"] as RoleName[] },
  { href: "/services/new", label: "New service", icon: Scissors, roles: ["owner", "admin"] as RoleName[] },
  { href: "/staff/new", label: "Add staff", icon: UserCog, roles: ["owner", "admin"] as RoleName[] },
]

function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Toggle theme"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="relative"
    >
      <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
    </Button>
  )
}

function BrandMark({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link href="/dashboard" className={cn("flex items-center gap-3 rounded-lg focus-ring", collapsed && "justify-center")}>
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
        <Calendar className="h-4 w-4" />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">SupaBuyer</div>
          <div className="truncate text-[11px] text-muted-foreground">Booking OS</div>
        </div>
      )}
    </Link>
  )
}

function NavList({
  role,
  onNavigate,
  compact = false,
}: {
  role: RoleName
  onNavigate?: () => void
  compact?: boolean
}) {
  const pathname = usePathname()
  const allowedNav = NAV.filter((item) => item.roles.includes(role))

  return (
    <nav className={cn("flex flex-col gap-1", compact ? "px-2 py-2" : "px-3 py-3")}>
      {allowedNav.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/")
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-premium focus-ring",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <item.icon className={cn("h-4 w-4 shrink-0", !active && "text-muted-foreground group-hover:text-foreground")} />
            <span className="truncate">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}

function MobileBottomNav({ role }: { role: RoleName }) {
  const pathname = usePathname()
  const items = NAV.filter((item) => item.roles.includes(role)).slice(0, 5)

  return (
    <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-lg border bg-card/95 p-1 shadow-premium-lg backdrop-blur md:hidden">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/")
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex h-11 flex-col items-center justify-center gap-0.5 rounded-md text-[10px] font-medium transition-premium",
              active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <item.icon className="h-4 w-4" />
            <span className="max-w-full truncate px-1">{item.label}</span>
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
          <Avatar className="h-7 w-7 border">
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[140px] truncate text-sm font-medium sm:inline">{user.name ?? user.email}</span>
          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>
          <div className="text-sm font-medium">{user.name ?? "Signed in"}</div>
          <div className="truncate text-xs font-normal text-muted-foreground">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="items-start gap-3">
          <Building2 className="mt-0.5 h-4 w-4" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{org.name}</div>
            <div className="text-xs text-muted-foreground">Organization workspace</div>
          </div>
          <Badge variant="secondary" className="capitalize">{role}</Badge>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`/book/${org.slug}`} target="_blank" className="flex items-center gap-2">
            <ExternalLink className="h-4 w-4" />
            Public booking page
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={async () => {
            await signOut({ redirect: false })
            toast.success("Signed out")
            router.push("/auth/signin")
            router.refresh()
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CommandPalette({
  open,
  onOpenChange,
  role,
  org,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  role: RoleName
  org: { slug: string }
}) {
  const router = useRouter()
  const go = (href: string) => {
    onOpenChange(false)
    router.push(href)
  }

  const allowedNav = NAV.filter((item) => item.roles.includes(role))
  const allowedCreate = CREATE_ACTIONS.filter((item) => item.roles.includes(role))

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-2xl">
      <CommandInput placeholder="Search pages and actions..." />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No matching command.</CommandEmpty>
        <CommandGroup heading="Go to">
          {allowedNav.map((item) => (
            <CommandItem key={item.href} value={`${item.label} ${item.description}`} onSelect={() => go(item.href)}>
              <item.icon className="h-4 w-4" />
              <div className="flex min-w-0 flex-col">
                <span>{item.label}</span>
                <span className="truncate text-xs text-muted-foreground">{item.description}</span>
              </div>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Create">
          {allowedCreate.map((item) => (
            <CommandItem key={item.href} value={item.label} onSelect={() => go(item.href)}>
              <item.icon className="h-4 w-4" />
              {item.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Workspace">
          <CommandItem value="public booking page" onSelect={() => window.open(`/book/${org.slug}`, "_blank")}>
            <ExternalLink className="h-4 w-4" />
            Public booking page
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  )
}

function QuickCreateMenu({ role }: { role: RoleName }) {
  const actions = CREATE_ACTIONS.filter((item) => item.roles.includes(role))

  if (actions.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          aria-label="Create"
          className="fixed bottom-6 right-6 z-40 hidden h-12 w-12 rounded-lg shadow-premium-lg md:inline-flex"
        >
          <Plus className="h-5 w-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-56">
        <DropdownMenuLabel className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          Quick create
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {actions.map((item) => (
          <DropdownMenuItem key={item.href} asChild>
            <Link href={item.href}>
              <item.icon className="h-4 w-4" />
              {item.label}
            </Link>
          </DropdownMenuItem>
        ))}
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
  const [commandOpen, setCommandOpen] = useState(false)
  const pathname = usePathname()

  const currentSection = useMemo(() => {
    return NAV.find((item) => pathname === item.href || pathname.startsWith(item.href + "/"))
  }, [pathname])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const key = event.key.toLowerCase()
      if ((event.metaKey || event.ctrlKey) && key === "k") {
        event.preventDefault()
        setCommandOpen((open) => !open)
      }
      if ((event.metaKey || event.ctrlKey) && event.shiftKey && key === "a") {
        event.preventDefault()
        window.location.assign("/appointments/new")
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className="app-bg min-h-screen bg-background text-foreground">
      <CommandPalette open={commandOpen} onOpenChange={setCommandOpen} role={role} org={org} />

      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-68 shrink-0 border-r bg-sidebar/82 backdrop-blur-xl md:flex md:flex-col">
          <div className="flex h-16 items-center border-b px-4">
            <BrandMark />
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-premium">
            <NavList role={role} />
          </div>
          <div className="border-t p-3">
            <Link
              href={`/book/${org.slug}`}
              target="_blank"
              className="flex items-center gap-3 rounded-lg border bg-card/70 p-3 text-sm transition-premium hover:border-ring/30 hover:bg-card"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-accent-foreground">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">Booking page</div>
                <div className="truncate text-xs text-muted-foreground">/{org.slug}</div>
              </div>
              <ExternalLink className="h-4 w-4 text-muted-foreground" />
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b bg-background/82 backdrop-blur-xl">
            <div className="flex h-16 items-center gap-3 px-4 md:px-6">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="w-72 p-0">
                  <SheetTitle className="sr-only">Navigation</SheetTitle>
                  <div className="flex h-16 items-center gap-3 border-b px-4">
                    <BrandMark />
                    <Button variant="ghost" size="icon" className="ml-auto" onClick={() => setMobileOpen(false)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <NavList role={role} onNavigate={() => setMobileOpen(false)} />
                </SheetContent>
              </Sheet>

              <div className="min-w-0 md:hidden">
                <BrandMark />
              </div>

              <div className="hidden min-w-0 md:block">
                <div className="text-sm font-semibold">{currentSection?.label ?? "Workspace"}</div>
                <div className="truncate text-xs text-muted-foreground">{org.name}</div>
              </div>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="ml-auto hidden h-9 min-w-[280px] max-w-md items-center gap-2 rounded-md border bg-card/70 px-3 text-left text-sm text-muted-foreground shadow-sm transition-premium hover:border-ring/30 hover:bg-card lg:flex"
              >
                <Search className="h-4 w-4" />
                <span className="flex-1 truncate">Search pages and actions</span>
                <Command className="h-3.5 w-3.5" />
              </button>

              <div className="ml-auto flex items-center gap-1 lg:ml-0">
                <Button variant="ghost" size="icon" aria-label="Open command palette" onClick={() => setCommandOpen(true)} className="lg:hidden">
                  <Search className="h-4 w-4" />
                </Button>
                <ThemeToggle />
                <UserMenu user={user} org={org} role={role} />
              </div>
            </div>
          </header>

          <main className="min-w-0 flex-1 pb-24 md:pb-0">
            {children}
          </main>
        </div>
      </div>

      <QuickCreateMenu role={role} />
      <MobileBottomNav role={role} />
    </div>
  )
}
