# SupaBuyer Bookings — Progress Tracker

> Multi-tenant appointment-booking SaaS. Built phase-by-phase per the project brief.

## Status Legend
- `todo` — not started
- `in_progress` — actively being built
- `done` — fully implemented (db + logic + UI + states + test)
- `blocked` — waiting on external input (e.g. API keys)

## Environment Adaptation

The brief specified **Supabase + Postgres + RLS**. The sandbox provides **Prisma + SQLite + NextAuth**. To preserve the spirit of the brief:

- Multi-tenancy is enforced via a **`withOrg()` data-access helper** that injects `organization_id` filters into every query. This is the SQLite-equivalent of RLS.
- Auth uses **NextAuth.js** (credentials + Google OAuth) instead of Supabase Auth.
- Roles/permissions are stored in `memberships`, `roles`, `permissions`, `role_permissions` tables and enforced via a `requirePermission()` server helper.
- All third-party integrations (Stripe, Twilio, Google Calendar, Zoom, Resend) are built behind **adapter interfaces** with sandbox/mock mode — clearly labeled in the UI when env vars are missing.

## Phases

### Phase 0 — Foundation
- [done] Prisma schema: organizations, memberships, roles, permissions, role_permissions, audit_logs
- [done] NextAuth (credentials provider, Google OAuth stub)
- [done] Org creation / onboarding flow
- [done] App shell: responsive sidebar, topbar, dark/light theme toggle
- [done] Role-aware route guards (requirePermission helper)
- [done] Seed script

### Phase 1 — Core Booking MVP
- [done] Service Categories & Services CRUD
- [done] Staff Management (profiles, assigned services)
- [done] Working Hours per staff (seeded with Mon-Fri 9-17 defaults)
- [done] Availability engine (working hours − appointments − time-off − buffers)
- [done] Customer Management (CRUD, search)
- [done] Public Online Booking page (5-step wizard, end-to-end verified)
- [done] Appointment Management (CRUD, status changes, detail view)
- [done] Calendar Day/Week/Month views (all responsive)
- [done] Dashboard KPIs (today, upcoming, weekly revenue, no-show rate)

### Phase 1+ — Bonus (Phase 4 preview built early to avoid orphan nav)
- [done] Reports & Analytics page (revenue/bookings timeseries, by-service, by-staff, status breakdown)
- [done] Audit Log viewer (filterable, CSV export)
- [done] Business Settings (booking rules, cancellation policy, buffer times, brand color)

### Phase 2 — Scheduling Power Features
- [done] Data model: time_off, waitlist_entries, appointment_recurrence_rules
- [todo] Drag-and-drop rescheduling (with conflict detection)
- [todo] Recurring appointments (edit-one vs edit-series)
- [todo] Time-Off requests/approval UI
- [todo] Waitlist auto-notify
- [todo] Walk-in booking

### Phase 3 — Money & Communications
- [todo] Stripe adapter (sandbox mode)
- [todo] Invoicing
- [todo] Coupons
- [todo] Notification system (Email/SMS/WhatsApp templates + log)
- [todo] Reviews & Feedback

### Phase 4 — Insights & Admin
- [todo] Full Reports & Analytics (filterable charts)
- [todo] Export to PDF/Excel/CSV
- [todo] Audit Log viewer
- [todo] Multi-location support (location switcher)
- [todo] Business Settings (branding, booking rules, cancellation policy, buffer times)

### Phase 5 — Integrations & API
- [todo] Google Calendar + Outlook two-way sync
- [todo] Zoom / Google Meet auto-generated links
- [todo] Public REST API (scoped by API key)
- [todo] Outgoing webhooks (signing + retry)

### Phase 6 — AI Layer
- [todo] Smart Scheduling (slot suggestions)
- [todo] No-Show Prediction (heuristic)
- [todo] Reminder optimization
- [todo] AI Business Insights (weekly summary)

### Phase 7 — Hardening Pass
- [todo] Responsive QA across all phases
- [todo] Accessibility pass
- [todo] Validation audit (every form has zod schema)
- [todo] Loading/empty/error state audit on every list
- [todo] Security review (RLS-equivalent checks, rate-limit public booking)
- [todo] Performance pass (indexes, image optimization, bundle size)
- [todo] Global search
- [todo] Cross-browser check
