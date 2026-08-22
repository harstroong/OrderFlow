# OrderFlow

Everything you need to sell digital products. All-in-one SaaS for Indonesian digital-product sellers (ebooks, online courses, templates, PDFs, memberships, etc.).

This repo is being built in phases per the OrderFlow master build prompt. **Phase 1 — Authentication + Workspace — is complete.**

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind v4)
- Supabase (Postgres, Auth, Row Level Security) — project `OrderFlow` (`dxogmjaogjnjxitprsij`)
- Server Actions for mutations (no separate REST layer for app-internal calls)

## Getting started

```bash
npm install
npm run dev
```

App runs at http://localhost:3000. Supabase URL/anon key are already in `.env.local` (safe to commit — these are public/publishable, not secrets).

## Phase 1 — what's implemented

- Register (name, email, password, confirm password) → creates `auth.users` row → `profiles` row (via DB trigger) → default workspace + membership + settings (via `create_workspace_for_current_user` RPC) → redirects to `/dashboard`.
- Login (email/password), with a generic "email atau password salah" error (no user enumeration).
- Forgot password → email link → `/reset-password` → update password. Response is always generic ("jika email terdaftar...") to avoid leaking which emails are registered.
- Google OAuth button wired to `supabase.auth.signInWithOAuth`. **Not functional yet** — Google OAuth credentials haven't been configured in the Supabase dashboard (Authentication → Providers → Google). This can't be done via the tools available in this session; someone with dashboard access needs to add the Google client ID/secret. Until then the button redirects back to `/login?error=google_not_configured`.
- Multi-tenant workspace model: `workspaces`, `workspace_members` (roles: owner/admin/editor/support/viewer), `workspace_settings`. Enforced with Postgres Row Level Security — verified directly against the database that:
  - A user can only see/query their own workspace(s).
  - A different authenticated user gets zero rows when querying another user's workspace/members/settings.
  - Anonymous (unauthenticated) requests get zero rows, not an error.
  - Deleting a user cascades and cleans up their profile/workspace/membership/settings.
- Auth-gated app shell: sidebar (desktop) + slide-over drawer (mobile) with the full OrderFlow nav. Only **Dashboard** is a real, working link in Phase 1 — every other nav item (Products, Orders, etc.) is intentionally rendered disabled with a "Segera" (coming soon) badge instead of linking to a page that doesn't exist yet, per the "no fake functionality" rule.
- Dashboard placeholder: shows the real logged-in user + real workspace data pulled from the DB (no fabricated numbers). Revenue/orders/etc. cards are explicitly labeled "Segera hadir" until Phase 2+ builds real data behind them.
- Marketing homepage at `/`.

## Known limitation in this sandbox

Outbound network from this build sandbox is restricted to an allowlist that does **not** include `*.supabase.co`, so the live register/login flow (which needs to reach Supabase Auth over HTTPS) could not be click-tested end-to-end from inside this environment. To compensate, the entire auth/workspace/RLS logic was verified directly at the database layer (creating real `auth.users` rows, simulating authenticated requests via `SET LOCAL request.jwt.claims`, and confirming the RPC, trigger, RLS policies, and cascade deletes all behave correctly — see migration history for what was tested). The Next.js app itself builds cleanly (`npm run build`), type-checks, lints clean, and every route returns the correct HTTP status.

**Recommended next step:** run `npm run dev` on a machine with normal internet access and click through Register → check inbox for confirmation email → Login → Dashboard once, to confirm real email delivery (Supabase's default email sender has rate limits — for production, configure custom SMTP under Authentication → Email in the Supabase dashboard).

## Database

Migrations live in `supabase/migrations/`. Tables: `profiles`, `workspaces`, `workspace_members`, `workspace_settings`. All have RLS enabled.

## Next phases

Phase 2 (real Dashboard metrics) → Phase 3 (Digital Products) → Phase 4 (Orders + Customers) → ... per the master build prompt. Not started yet — say the word and I'll pick up Phase 2.
