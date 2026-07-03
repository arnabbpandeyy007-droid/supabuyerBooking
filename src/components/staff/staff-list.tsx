"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/ui-utils/states"
import { Mail, MapPin, Phone, Search, Scissors, UserCog } from "lucide-react"

type Staff = {
  id: string
  name: string
  email: string | null
  phone: string | null
  bio: string | null
  color: string
  isActive: boolean
  services: { service: { id: string; name: string } }[]
  location: { name: string } | null
}

export function StaffList({
  staff,
}: {
  staff: Staff[]
  services: { id: string; name: string }[]
  locations: { id: string; name: string }[]
}) {
  const [search, setSearch] = useState("")

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return staff
    return staff.filter((s) =>
      s.name.toLowerCase().includes(q) ||
      (s.email ?? "").toLowerCase().includes(q) ||
      (s.phone ?? "").toLowerCase().includes(q) ||
      s.services.some((ss) => ss.service.name.toLowerCase().includes(q)) ||
      (s.location?.name ?? "").toLowerCase().includes(q)
    )
  }, [search, staff])

  if (staff.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No staff yet"
            description="Add your first team member to start assigning services and building the schedule."
            icon={<UserCog className="w-5 h-5" />}
            action={<Button asChild><Link href="/staff/new">Add staff</Link></Button>}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="surface-panel p-3">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search staff, services, or locations"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((s) => (
          <Card key={s.id} className="interactive-surface">
            <CardContent className="p-5">
              <div className="flex items-start gap-4">
                <Avatar className="h-12 w-12 border" style={{ background: s.color }}>
                  <AvatarFallback className="text-sm font-semibold text-white">
                    {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-semibold">{s.name}</h3>
                    {!s.isActive && <Badge variant="secondary">Inactive</Badge>}
                  </div>
                  {s.bio && <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">{s.bio}</p>}
                </div>
              </div>

              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                {s.email && (
                  <a href={`mailto:${s.email}`} className="flex items-center gap-2 truncate hover:text-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    {s.email}
                  </a>
                )}
                {s.phone && (
                  <a href={`tel:${s.phone}`} className="flex items-center gap-2 truncate hover:text-foreground">
                    <Phone className="h-3.5 w-3.5" />
                    {s.phone}
                  </a>
                )}
                {s.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5" />
                    <span className="truncate">{s.location.name}</span>
                  </div>
                )}
              </div>

              <div className="mt-4 border-t pt-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
                  <Scissors className="h-3.5 w-3.5" />
                  Services
                </div>
                {s.services.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {s.services.map((ss) => (
                      <Badge key={ss.service.id} variant="secondary">{ss.service.name}</Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No assigned services</p>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filtered.length === 0 && (
        <Card>
          <CardContent>
            <EmptyState title="No staff match your search" description="Try a different name, service, or location." icon={<Search className="w-5 h-5" />} />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
