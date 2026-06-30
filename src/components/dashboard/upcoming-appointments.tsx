import Link from "next/link"
import { EmptyState } from "@/components/ui-utils/states"
import { Calendar } from "lucide-react"
import { Badge } from "@/components/ui/badge"

type Item = {
  id: string
  startTime: Date
  status: string
  service: { name: string; durationMin: number }
  staff: { name: string } | null
  customer: { firstName: string; lastName: string }
}

const STATUS_TONES: Record<string, string> = {
  pending: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  completed: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  cancelled: "bg-muted text-muted-foreground",
  no_show: "bg-red-500/10 text-red-700 dark:text-red-400",
}

function formatTime(d: Date) {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
}

function formatDay(d: Date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(d)
  target.setHours(0, 0, 0, 0)
  const diff = (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  if (diff === 0) return "Today"
  if (diff === 1) return "Tomorrow"
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
}

export function UpcomingAppointments({ appointments }: { appointments: Item[] }) {
  if (appointments.length === 0) {
    return (
      <EmptyState
        title="No upcoming appointments"
        description="Bookings made on your public page will appear here."
        icon={<Calendar className="w-5 h-5" />}
      />
    )
  }
  return (
    <ul className="divide-y">
      {appointments.map((a) => (
        <li key={a.id}>
          <Link href={`/appointments/${a.id}`} className="flex items-center gap-3 py-2.5 hover:bg-muted/40 -mx-2 px-2 rounded-md transition-colors">
            <div className="text-xs text-muted-foreground w-16 shrink-0">
              <div className="font-medium text-foreground">{formatTime(a.startTime)}</div>
              <div>{formatDay(a.startTime)}</div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{a.service.name}</p>
              <p className="text-xs text-muted-foreground truncate">
                {a.customer.firstName} {a.customer.lastName}
                {a.staff ? ` · ${a.staff.name}` : ""}
              </p>
            </div>
            <Badge variant="secondary" className={`text-[10px] capitalize ${STATUS_TONES[a.status] ?? ""}`}>
              {a.status.replace("_", " ")}
            </Badge>
          </Link>
        </li>
      ))}
    </ul>
  )
}
