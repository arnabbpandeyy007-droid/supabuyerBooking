# SupaBuyer Bookings — Progress Tracker

> Multi-tenant appointment-booking SaaS. Built phase-by-phase per the project brief.

## Status Legend
- `todo` — not started
- `in_progress` — actively being built
- `done` — fully implemented (db + logic + UI + states + test)
- `blocked` — waiting on external input (e.g. API keys)

## Crash Log & Post-Mortems

### 2026-06-30 — Redirect loop on preview URL (cached 301/308 from trailing-slash config change)
- **Symptom**: `ERR_TOO_MANY_REDIRECTS` on the preview domain. Could not reproduce on localhost or via curl — only appeared in real browsers.
- **Root cause**: The `trailingSlash` config was changed from default (false) to `true` in an earlier fix. This caused two different permanent redirect responses to be cached by the browser at different times:
  - Old config (trailingSlash: false): `/dashboard/` → `308` → `/dashboard` (cached permanently)
  - New config (trailingSlash: true): `/dashboard` → `301` → `/dashboard/` (cached permanently)
  - The browser replayed both cached redirects: `/dashboard` → (cached 301) → `/dashboard/` → (cached 308) → `/dashboard` → loop forever. The server no longer sends the 308, but the browser never asks the server — it uses the cached redirect.
- **Why curl/localhost didn't reproduce**: curl doesn't cache redirects. localhost uses a different domain with no prior cached redirects. Only a real browser with history on the preview domain has the stale cached 308.
- **Fix** (two parts, in `src/proxy.ts` — Next.js 16 renamed `middleware.ts` to `proxy.ts`):
  1. Set `Cache-Control: no-store, no-cache, must-revalidate` on ALL responses (including page renders and redirects). This prevents any NEW redirect from being cached.
  2. Set `Clear-Site-Data: "cache"` on the root URL `/` (and on its 307 redirect to `/dashboard` when logged in). When the user visits the homepage, the browser clears its entire cache for the origin — including the stale cached 308. This breaks the existing loop without requiring the user to manually clear their cache.
- **Note**: The Next.js trailing-slash 301 redirect (`/dashboard` → `/dashboard/`) is generated at the routing level, BEFORE the proxy runs, so the proxy cannot add `Cache-Control` to it. This is acceptable because that 301 is correct and stable — caching it is fine. The problem was only the OLD cached 308, which `Clear-Site-Data` flushes.
- **Verification**: `bun run build` passes clean (proxy compiles as "ƒ Proxy (Middleware)"). All redirect chains via curl terminate at 200. Browser test: login → dashboard renders "Welcome, Sarah" → no errors.
- **Lesson**: When changing `trailingSlash` (or any redirect-producing config) on a deployed app, the browser's cached permanent redirects from the old config will conflict with the new config. Always set `Cache-Control: no-store` on redirect responses and add a `Clear-Site-Data: "cache"` escape hatch on a stable route (like `/`) to flush stale caches.

### 2026-06-30 — Login fails in preview iframe (third-party cookie blocking)
- **Symptom**: User enters correct credentials, clicks Sign in, but stays on the signin page / gets bounced back. No visible error.
- **Root cause**: The preview panel is an iframe on a different domain than the chat UI (chat on `chat.z.ai`, preview on `preview-chat-*.space-z.ai`). NextAuth's default cookie config uses `SameSite=Lax`, which Chrome/Safari/Firefox silently DROP when set in a third-party (iframe) context. The POST `/api/auth/callback/credentials` returns 200 and sets the cookie, but the browser discards it immediately. The next navigation to `/dashboard/` has no session → `requireOrg()` redirects to `/auth/signin` → user is stuck in a loop that looks like "login doesn't work."
- **Fix**: Explicitly configured NextAuth cookies in `src/lib/auth.ts` with `sameSite: "none"`, `secure: true`, `httpOnly: true`. This tells the browser the cookie is intended for cross-site use and should be retained in iframe contexts. `Secure` is required for `SameSite=None` (the preview URL is HTTPS, so this works).
- **Verification**: Raw `Set-Cookie` header now reads `...; Path=/; HttpOnly; Secure; SameSite=None`. curl confirms: with cookie → 200 + dashboard content; without cookie → 307 to signin. Browser flow: clear cookies → login → `/dashboard/` renders "Welcome, Sarah".
- **Lesson**: Any auth system running inside a preview/embedded iframe needs `SameSite=None; Secure` cookies. Default `SameSite=Lax` will silently break login in third-party contexts.

### 2026-06-30 — Production build crash on `/auth/signin` (useSearchParams Suspense)
- **Symptom**: `bun run build` failed with `useSearchParams() should be wrapped in a suspense boundary at page "/auth/signin"`. Dev mode worked because Next.js bailed out to client-side rendering, but the production build (and any static prerender attempt) crashed.
- **Root cause**: `src/app/auth/signin/page.tsx` called `useSearchParams()` directly in the page component (line 16). Next.js requires any component using `useSearchParams()` to be wrapped in a `<Suspense>` boundary so the static shell can prerender without the search params.
- **Fix**: Split the signin page into a `SignInForm` component (which uses `useSearchParams`) and a default-export `SignInPage` wrapper that renders `<Suspense fallback={...}><SignInForm /></Suspense>`. Also removed a dead `useSearchParams` import from `src/components/calendar/calendar-view.tsx` that was imported but never called.
- **Verification**: `bun run build` now succeeds cleanly (29/29 pages, 0 errors, 0 warnings). `bun run dev` boots clean. Browser load of `/auth/signin/`, signin flow, and `/dashboard/` all work end-to-end with no console errors.
- **Lesson**: Always wrap `useSearchParams()` in Suspense. Run `bun run build` (not just dev) before declaring a phase done — dev mode hides this class of error.

### 2026-06-30 — Redirect loop on preview URL (trailing-slash fight)
- **Symptom**: `preview-*.space-z.ai redirected you too many times`.
- **Root cause**: The preview gateway (Caddy) forces trailing slashes ON (`/dashboard` → 301 → `/dashboard/`), but Next.js with default config (`trailingSlash: false`) strips them (`/dashboard/` → 308 → `/dashboard`). They fought → infinite loop.
- **Fix**: Set `trailingSlash: true` in `next.config.ts` so Next.js also uses trailing slashes. Now both agree.
- **Lesson**: When deploying behind a gateway that rewrites URLs, align Next.js's `trailingSlash` setting with the gateway's behavior.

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

### Batch 2 — Drag & Drop Scheduling (partial)
- [done] Multi-staff agenda view (staff columns × time rows, new 4th calendar view)
- [done] Drag to reschedule (time + staff reassignment) via @dnd-kit in agenda view
- [done] Conflict prevention — pre-computed valid/invalid drop targets, visually flagged (green=valid, red=occupied)
- [done] 30-min grid snapping on drop
- [done] Confirmation dialog on drop (From → To summary, notify-customer toggle)
- [done] Optimistic update + server-side re-validation + rollback on failure
- [done] Undo toast (7s revert window) on successful move
- [done] Keyboard "Move appointment" dialog (full keyboard path, same validation + undo)
- [done] Reschedule API with excludeAppointmentId for conflict checking (server is the integrity boundary)
- [done] Audit logging as appointment.reschedule (before/after times + staff)
- [todo] Resize to change duration (edge-drag, grid-snapped)
- [todo] Drag-to-create (click-drag empty slots to open booking modal)
- [todo] Drag from waitlist (needs waitlist UI first)
- [todo] Recurring series handling (needs recurring UI first)
- [todo] Real-time sync across viewers (needs WebSocket mini-service)
- [todo] Auto-scroll while dragging
- [todo] Touch long-press to initiate drag

### Batch 1 — Additional Scheduling/Calendar Features
- [done] Blackout dates (business-level closures — holidays, training days) — schema + API + admin UI + availability engine integration
- [done] Calendar legend (color-coding key by service)
- [done] Hover preview card on calendar appointments (customer, staff, status, history)
- [done] Jump-to-date picker on calendar toolbar
- [done] First-time vs returning customer flag (✨ on calendar + detail page)
- [done] No-show history flag (⚠ on calendar + warning box on detail page)
- [done] One-click rebook from appointment detail
- [done] Staff-to-staff reassignment (with service-training + availability checks, audit logged)
- [done] Printable daily schedule (per-staff tables, summary stats, print-friendly layout)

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
