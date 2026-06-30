/**
 * Availability engine.
 *
 * Computes open slots for a service + (optional) staff on a given day:
 *   open slots = working hours
 *              − existing appointments (with buffer)
 *              − time-off
 *              − booking lead time
 *
 * All times are stored as UTC Date objects in the DB; we project them
 * onto the org's timezone for display purposes.
 */

import { db } from "@/lib/db"
import { addMinutes, areIntervalsOverlapping, differenceInMinutes, startOfDay, addDays, isSameDay } from "date-fns"

export type Slot = {
  startTime: Date
  endTime: Date
  staffId: string | null
  staffName?: string
}

function parseTimeOfDay(time: string): { hours: number; minutes: number } {
  const [h, m] = time.split(":").map(Number)
  return { hours: h, minutes: m ?? 0 }
}

function setTimeOnDate(date: Date, time: string): Date {
  const { hours, minutes } = parseTimeOfDay(time)
  const d = new Date(date)
  d.setHours(hours, minutes, 0, 0)
  return d
}

export async function getAvailableSlots(params: {
  organizationId: string
  serviceId: string
  staffId?: string
  date: Date
}): Promise<Slot[]> {
  const { organizationId, serviceId, date, staffId } = params

  const service = await db.service.findFirst({
    where: { id: serviceId, organizationId, isActive: true },
  })
  if (!service) return []

  // Resolve candidate staff members: explicitly chosen, or all who can deliver this service
  let staffIds: string[] = []
  if (staffId) {
    const ok = await db.staffService.findUnique({ where: { staffId_serviceId: { staffId, serviceId } } })
    if (!ok) return []
    staffIds = [staffId]
  } else {
    const links = await db.staffService.findMany({
      where: { serviceId },
      include: { staff: { select: { id: true, isActive: true, name: true } } },
    })
    staffIds = links.filter((l) => l.staff.isActive).map((l) => l.staff.id)
  }
  if (staffIds.length === 0) return []

  // Day window (local day of `date`)
  const dayStart = startOfDay(date)
  const dayEnd = addDays(dayStart, 1)

  // Check for business-level blackout dates (holidays, closures).
  // If the requested day falls within a blackout, return no slots.
  const blackout = await db.blackoutDate.findFirst({
    where: {
      organizationId,
      startDate: { lt: dayEnd },
      endDate: { gt: dayStart },
    },
  })
  if (blackout) return []

  // Pull all working hours for the candidate staff for this weekday
  const weekday = dayStart.getDay()
  const workingHours = await db.workingHours.findMany({
    where: {
      organizationId,
      staffId: { in: staffIds },
      dayOfWeek: weekday,
      isWorking: true,
    },
  })

  // Pull existing appointments + time-off for the same staff on that day
  const [appointments, timeOff] = await Promise.all([
    db.appointment.findMany({
      where: {
        organizationId,
        staffId: { in: staffIds },
        startTime: { gte: dayStart, lt: dayEnd },
        status: { in: ["pending", "confirmed"] },
      },
      select: { staffId: true, startTime: true, endTime: true, serviceId: true },
    }),
    db.timeOff.findMany({
      where: {
        organizationId,
        staffId: { in: staffIds },
        status: "approved",
        startDate: { lt: dayEnd },
        endDate: { gt: dayStart },
      },
      select: { staffId: true, startDate: true, endDate: true },
    }),
  ])

  // Pull each appointment's service buffers so we can extend the busy interval
  const apptServiceIds = Array.from(new Set(appointments.map((a) => a.serviceId)))
  const apptServices = await db.service.findMany({
    where: { id: { in: apptServiceIds } },
    select: { id: true, bufferBeforeMin: true, bufferAfterMin: true },
  })
  const apptServiceMap = new Map(apptServices.map((s) => [s.id, s]))

  const busyByStaff = new Map<string, { start: Date; end: Date }[]>()
  for (const a of appointments) {
    if (!a.staffId) continue
    const svc = apptServiceMap.get(a.serviceId)
    const bufBefore = svc?.bufferBeforeMin ?? 0
    const bufAfter = svc?.bufferAfterMin ?? 0
    const start = addMinutes(a.startTime, -bufBefore)
    const end = addMinutes(a.endTime, bufAfter)
    if (!busyByStaff.has(a.staffId)) busyByStaff.set(a.staffId, [])
    busyByStaff.get(a.staffId)!.push({ start, end })
  }
  for (const t of timeOff) {
    if (!busyByStaff.has(t.staffId)) busyByStaff.set(t.staffId, [])
    busyByStaff.get(t.staffId)!.push({ start: t.startDate, end: t.endDate })
  }

  // Booking lead time (don't allow slots in the past or within the next hour)
  // The 1-hour buffer prevents race conditions where a slot is shown as available
  // but becomes "in the past" by the time the user completes the booking.
  const now = new Date()
  const minBookableTime = new Date(now.getTime() + 60 * 60 * 1000) // now + 1 hour

  const slots: Slot[] = []
  for (const staff of staffIds) {
    const hours = workingHours.filter((w) => w.staffId === staff)
    if (hours.length === 0) continue
    const busy = busyByStaff.get(staff) ?? []

    for (const wh of hours) {
      let cursor = setTimeOnDate(dayStart, wh.startTime)
      const shiftEnd = setTimeOnDate(dayStart, wh.endTime)
      const serviceEnd = (start: Date) => addMinutes(start, service.durationMin)

      // Step by 15-minute increments
      while (serviceEnd(cursor) <= shiftEnd) {
        const slotStart = cursor
        const slotEnd = serviceEnd(cursor)

        // Skip slots that start within the next hour (lead time buffer)
        if (slotStart < minBookableTime) {
          cursor = addMinutes(cursor, 15)
          continue
        }

        // Check conflict with any busy interval
        const conflict = busy.some((b) =>
          areIntervalsOverlapping({ start: slotStart, end: slotEnd }, { start: b.start, end: b.end }),
        )
        if (!conflict) {
          const staffProfile = await db.staffProfile.findUnique({
            where: { id: staff },
            select: { name: true },
          })
          slots.push({
            startTime: slotStart,
            endTime: slotEnd,
            staffId: staff,
            staffName: staffProfile?.name,
          })
        }
        cursor = addMinutes(cursor, 15)
      }
    }
  }

  // Deduplicate: if multiple staff can serve the same slot, keep one with staffName listed
  const dedup = new Map<string, Slot>()
  for (const s of slots) {
    const key = s.startTime.toISOString()
    const existing = dedup.get(key)
    if (!existing) {
      dedup.set(key, s)
    }
  }

  return Array.from(dedup.values()).sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
}

/**
 * Check whether a specific (staff, start, end) interval is bookable.
 * Used by the booking creation endpoint to prevent race conditions.
 */
export async function isSlotBookable(params: {
  organizationId: string
  serviceId: string
  staffId: string
  startTime: Date
  endTime: Date
  excludeAppointmentId?: string // when rescheduling, exclude the appt being moved
}): Promise<{ ok: boolean; reason?: string }> {
  const { organizationId, serviceId, staffId, startTime, endTime, excludeAppointmentId } = params

  const service = await db.service.findFirst({
    where: { id: serviceId, organizationId, isActive: true },
  })
  if (!service) return { ok: false, reason: "Service not found" }

  const link = await db.staffService.findUnique({ where: { staffId_serviceId: { staffId, serviceId } } })
  if (!link) return { ok: false, reason: "Staff cannot deliver this service" }

  // Check for business-level blackout dates
  const blackout = await db.blackoutDate.findFirst({
    where: {
      organizationId,
      startDate: { lt: endTime },
      endDate: { gt: startTime },
    },
  })
  if (blackout) return { ok: false, reason: `Business closed: ${blackout.title}` }

  const weekday = startTime.getDay()
  const wh = await db.workingHours.findMany({
    where: { organizationId, staffId, dayOfWeek: weekday, isWorking: true },
  })
  if (wh.length === 0) return { ok: false, reason: "Staff not working this day" }

  // Confirm slot fits inside one of the working-hours windows
  const dayStart = startOfDay(startTime)
  const insideHours = wh.some((w) => {
    const ws = setTimeOnDate(dayStart, w.startTime)
    const we = setTimeOnDate(dayStart, w.endTime)
    return startTime >= ws && endTime <= we
  })
  if (!insideHours) return { ok: false, reason: "Outside working hours" }

  // Check conflicts (excluding the appointment being rescheduled, if any)
  const [appts, timeOff] = await Promise.all([
    db.appointment.findMany({
      where: {
        organizationId,
        staffId,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
        status: { in: ["pending", "confirmed"] },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
      include: { service: { select: { bufferBeforeMin: true, bufferAfterMin: true } } },
    }),
    db.timeOff.findMany({
      where: {
        organizationId,
        staffId,
        status: "approved",
        startDate: { lt: endTime },
        endDate: { gt: startTime },
      },
    }),
  ])

  if (timeOff.length > 0) return { ok: false, reason: "Staff on time-off" }

  for (const a of appts) {
    const bufStart = addMinutes(a.startTime, -(a.service.bufferBeforeMin ?? 0))
    const bufEnd = addMinutes(a.endTime, a.service.bufferAfterMin ?? 0)
    if (areIntervalsOverlapping({ start: startTime, end: endTime }, { start: bufStart, end: bufEnd })) {
      return { ok: false, reason: "Conflicts with another appointment" }
    }
  }

  // Require at least 1 hour lead time to prevent race conditions
  const minBookableTime = new Date(Date.now() + 60 * 60 * 1000)
  if (startTime < minBookableTime) {
    return { ok: false, reason: "This slot is too soon — please pick a time at least 1 hour from now" }
  }

  return { ok: true }
}
