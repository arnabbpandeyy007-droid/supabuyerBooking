"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui-utils/states"
import { Search, ShieldAlert, Download } from "lucide-react"
import { format } from "date-fns"

type Log = {
  id: string
  actorId: string | null
  actorEmail: string | null
  action: string
  targetType: string | null
  targetId: string | null
  ipAddress: string | null
  createdAt: Date
}

const ACTION_TONES: Record<string, string> = {
  create: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  update: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  delete: "bg-red-500/10 text-red-700 dark:text-red-400",
}

function toneFor(action: string) {
  if (action.includes("create")) return ACTION_TONES.create
  if (action.includes("delete")) return ACTION_TONES.delete
  if (action.includes("update")) return ACTION_TONES.update
  return ""
}

export function AuditLogTable({
  logs,
  currentAction,
  currentActor,
  currentPage,
  totalPages,
  totalEntries,
}: {
  logs: Log[]
  currentAction?: string
  currentActor?: string
  currentPage: number
  totalPages: number
  totalEntries: number
}) {
  const router = useRouter()
  const [action, setAction] = useState(currentAction ?? "")
  const [actor, setActor] = useState(currentActor ?? "")

  function applyFilters() {
    const params = new URLSearchParams()
    if (action) params.set("action", action)
    if (actor) params.set("actor", actor)
    // Reset to page 1 on new filter
    params.set("page", "1")
    router.push(`/audit-log?${params.toString()}`)
  }

  function changePage(p: number) {
    const params = new URLSearchParams()
    if (action) params.set("action", action)
    if (actor) params.set("actor", actor)
    params.set("page", String(p))
    router.push(`/audit-log?${params.toString()}`)
  }

  function exportCsv() {
    const headers = ["timestamp", "actor", "action", "target_type", "target_id", "ip"]
    const rows = logs.map((l) => [
      l.createdAt.toISOString(),
      l.actorEmail ?? "",
      l.action,
      l.targetType ?? "",
      l.targetId ?? "",
      l.ipAddress ?? "",
    ])
    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n")
    const blob = new Blob([csv], { type: "text/csv" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `audit-log-${format(new Date(), "yyyy-MM-dd")}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  if (logs.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <EmptyState
            title="No audit entries yet"
            description="Sensitive actions like creating, updating, or deleting records will appear here."
            icon={<ShieldAlert className="w-5 h-5" />}
          />
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1 space-y-1">
          <Label htmlFor="action" className="text-xs">Action contains</Label>
          <Input id="action" placeholder="e.g. appointment" value={action} onChange={(e) => setAction(e.target.value)} />
        </div>
        <div className="flex-1 space-y-1">
          <Label htmlFor="actor" className="text-xs">Actor contains</Label>
          <Input id="actor" placeholder="email" value={actor} onChange={(e) => setActor(e.target.value)} />
        </div>
        <div className="flex items-end gap-2">
          <Button onClick={applyFilters}><Search className="w-4 h-4 mr-1" /> Filter</Button>
          <Button variant="outline" onClick={exportCsv}><Download className="w-4 h-4 mr-1" /> CSV</Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="divide-y">
            {logs.map((l) => (
              <div key={l.id} className="flex items-start gap-3 p-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary" className={`text-[10px] ${toneFor(l.action)}`}>{l.action}</Badge>
                    {l.targetType && <Badge variant="outline" className="text-[10px]">{l.targetType}</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {l.actorEmail ?? "system"}{l.ipAddress ? ` · ${l.ipAddress}` : ""}
                    {l.targetId ? ` · target: ${l.targetId.slice(0, 8)}…` : ""}
                  </p>
                </div>
                <div className="text-xs text-muted-foreground whitespace-nowrap">
                  {format(l.createdAt, "MMM d, yyyy h:mm a")}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t pt-3 mt-3 text-sm">
          <p className="text-xs text-muted-foreground">
            Showing page {currentPage} of {totalPages} ({totalEntries} entries total)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => changePage(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => changePage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
