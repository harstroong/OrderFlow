# Deploying OrderFlow to Vercel

Status: codebase is production-ready (Phase 1–9 complete, Milestones 1–8 complete,
Phase 10 audit-only, `tsc`/`lint`/`build` all clean, 35 routes). This doc covers
the remaining steps to actually ship it, and why two of them can't be automated.

## Why this needs a manual step

This project's build/audit work runs in a sandboxed environment with:
- No outbound network access to `vercel.com` / `api.vercel.com` (blocked at the
  proxy level) — the Vercel CLI cannot log in or deploy from that sandbox.
- No stored GitHub credentials — pushing to a remote requires your own
  authenticated `git` (SSH key or HTTPS credential helper), which only exists
  on your own machine.

Everything else (git history, env var inventory, this checklist) is already
done. The two steps below are the only ones that need to run on your machine.

## 1. Push to GitHub

A local git repo was already initialized in this folder, with an initial
commit (no secrets — `.env*` is gitignored and was verified excluded before
committing) and `origin` pointing at `https://github.com/harstroong/OrderFlow.git`.

From a terminal on your own machine, in this folder:

```bash
git push -u origin main
```

If the GitHub repo isn't empty (has a README/license already), you may need
`git push -u origin main --force` on this first push only — check the repo
first so you don't overwrite something you wanted to keep.

## 2. Create the Vercel project

Recommended path (no CLI needed, works around the network restriction above):

1. Go to https://vercel.com/new
2. Import the `harstroong/OrderFlow` GitHub repo.
3. Framework preset: Next.js (auto-detected). Root Directory: leave as `.`
   (the repo root already *is* the Next.js app — `package.json` sits at the
   top level).
4. Add the environment variables below *before* the first deploy, or the
   build will succeed but payment/download/auth-redirect features will
   silently misbehave.

Alternative (your machine, if you'd rather use the CLI): `npm i -g vercel`,
`vercel login`, `vercel link`, `vercel env add <NAME> production` for each
variable below, then `vercel --prod`.

## 3. Environment variables

Copy the *names* below into Vercel; the actual values come from your own
`.env.local` / provider dashboards — never share them in chat or commit them.

### Public (safe for client) — required
| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Same as local |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same as local |
| `NEXT_PUBLIC_SITE_URL` | **Must change** — currently `http://localhost:3000` locally. Set to your real production URL, e.g. `https://orderflow.vercel.app` or your custom domain. Used as a fallback for auth redirects, notification links, and order detail download links. |

### Server-only secrets — required
| Variable | Notes |
|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | **Currently unset even locally.** Without it, the customer digital-download signed-URL flow and the Phase 9 notification queue both silently no-op. Get it from Supabase Dashboard → Project Settings → API. |
| `PAYMENT_PROVIDER` | `duitku` |
| `PAYMENT_ENVIRONMENT` | `sandbox` while testing on the new URL, `production` when you're ready to take real payments |
| `DUITKU_MERCHANT_CODE` | From Duitku merchant portal |
| `DUITKU_API_KEY` | From Duitku merchant portal |
| `DUITKU_CALLBACK_URL` | **Currently unset locally (was localhost, not reachable by Duitku).** Must be `https://<your-vercel-domain>/api/webhooks/payment/duitku` |
| `DUITKU_RETURN_URL` | **Currently unset locally.** Must be `https://<your-vercel-domain>/checkout/<orderReference>` pattern per `docs/payment/duitku.md` |
| `PAYMENT_INTERNAL_RPC_SECRET` | Same value as local — fetch again with `select secret from public._payment_internal_secrets;` if you don't have it handy, never regenerate unless you also update the DB row |

### Server-only secrets — optional (WhatsApp, currently disabled)
Leave all unset to keep WhatsApp fully disabled (every send path treats this
as a safe no-op). Only fill in if you're ready to turn WhatsApp notifications
on:
`WHATSAPP_PROVIDER`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`,
`WHATSAPP_API_VERSION`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`,
`WHATSAPP_TEMPLATE_LANGUAGE_CODE`, `WHATSAPP_TEMPLATE_ORDER_CREATED`,
`WHATSAPP_TEMPLATE_PAYMENT_PENDING`, `WHATSAPP_TEMPLATE_PAYMENT_PAID`,
`WHATSAPP_TEMPLATE_PAYMENT_FAILED`, `WHATSAPP_TEMPLATE_PAYMENT_EXPIRED`,
`WHATSAPP_TEMPLATE_DIGITAL_PRODUCT_READY`.

### Not needed in production
`PAYMENT_SERVER_KEY` — only used if `PAYMENT_PROVIDER=midtrans` (legacy,
inactive path). Leave unset.

## 4. After the first deploy

- Update the Duitku merchant dashboard's callback/return URL settings if
  they also need to be registered on Duitku's side, per `docs/payment/duitku.md`.
- If Supabase Auth has a "Site URL" / redirect allow-list setting, add the
  new production domain there too (`auth/callback` route depends on it).
- Smoke test: register/login, create a product, submit an order form,
  complete a sandbox payment, confirm the webhook marks it paid, confirm the
  digital download link works (validates `SUPABASE_SERVICE_ROLE_KEY`).
- No database migration is needed for this deploy — schema is unchanged.
