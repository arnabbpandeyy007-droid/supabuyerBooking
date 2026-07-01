"use client"

import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { EmptyState } from "@/components/ui-utils/states"
import { Scissors } from "lucide-react"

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

export function StaffList({ staff }: { staff: Staff[]; services: { id: string; name: string }[]; locations: { id: string; name: string }[] }) {
  if (staff.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No staff yet"
            description="Add your first team member to start assigning them services."
            icon={<Scissors className="w-5 h-5" />}
            action={<button className="text-sm text-primary underline" onClick={() => {}}>Add staff</button>}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="p-0">
        <div className="divide-y">
          {staff.map((s) => (
            <div key={s.id} className="flex items-start gap-3 p-4">
              <Avatar className="w-10 h-10" style={{ background: s.color }}>
                <AvatarFallback className="text-white text-sm font-medium">
                  {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium">{s.name}</p>
                  {!s.isActive && <Badge variant="secondary" className="text-[10px]">Inactive</Badge>}
                  {s.location && <Badge variant="outline" className="text-[10px]">{s.location.name}</Badge>}
                </div>
                {s.email && <p className="text-xs text-muted-foreground mt-0.5">{s.email}</p>}
                {s.bio && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{s.bio}</p>}
                {s.services.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {s.services.map((ss) => (
                      <Badge key={ss.service.id} variant="secondary" className="text-[10px]">{ss.service.name}</Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
