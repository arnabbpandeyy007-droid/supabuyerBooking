"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { EmptyState } from "@/components/ui-utils/states"
import { Clock, DollarSign, Search, Scissors, Trash2 } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

type Service = {
  id: string
  name: string
  description: string | null
  durationMin: number
  price: number
  color: string
  isActive: boolean
  isOnline: boolean
  category: { name: string } | null
  staffServices: { staff: { id: string; name: string } }[]
}

function formatCurrency(amount: number, currency: string) {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount) } catch { return `$${amount.toFixed(2)}` }
}

export function ServicesTable({
  services,
  currency,
}: {
  services: Service[]
  categories: { id: string; name: string }[]
  currency: string
}) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const filtered = services.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.category?.name.toLowerCase().includes(search.toLowerCase()),
  )

  async function toggleActive(id: string, value: boolean) {
    const res = await fetch(`/api/services/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: value }),
    })
    if (res.ok) {
      toast.success(`Service ${value ? "activated" : "deactivated"}`)
      router.refresh()
    } else {
      toast.error("Failed to update")
    }
  }

  async function deleteService(id: string) {
    const res = await fetch(`/api/services/${id}`, { method: "DELETE" })
    if (res.ok) {
      toast.success("Service deleted")
      router.refresh()
    } else {
      toast.error("Failed to delete")
    }
  }

  if (services.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No services yet"
            description="Create your first service to start accepting bookings."
            icon={<Scissors className="w-5 h-5" />}
            action={<Button asChild><Link href="/services/new">New service</Link></Button>}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search services…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="divide-y">
            {filtered.map((s) => (
              <div key={s.id} className="flex items-center gap-3 p-4">
                <div className="w-1.5 self-stretch rounded-full" style={{ background: s.color }} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium truncate">{s.name}</p>
                    {s.category && <Badge variant="outline" className="text-[10px]">{s.category.name}</Badge>}
                    {!s.isActive && <Badge variant="secondary" className="text-[10px]">Inactive</Badge>}
                    {s.isOnline && <Badge variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">Online</Badge>}
                  </div>
                  {s.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{s.description}</p>}
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {s.durationMin}m</span>
                    <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" /> {formatCurrency(s.price, currency)}</span>
                    {s.staffServices.length > 0 && (
                      <span>{s.staffServices.length} staff</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Switch checked={s.isActive} onCheckedChange={(v) => toggleActive(s.id, v)} />
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete "{s.name}"?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove the service from your booking page. Existing appointments are not affected.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteService(s.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="py-8 text-center text-sm text-muted-foreground">No services match your search.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
