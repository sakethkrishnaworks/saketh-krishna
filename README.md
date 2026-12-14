# Fit Kaizen — Unlock Your Potential

Mobile-first storefront for premium digital cookbooks and 1:1 nutrition coaching. Built with **Next.js 16**, **Supabase** (Postgres + RLS + realtime), and **Razorpay** payments.

## Prerequisites

- Node.js 18+
- A Supabase project
- A Razorpay account (test keys work)

## 1. Install

```bash
npm install
```

## 2. Configure environment

```bash
cp .env.example .env
```

Fill in `.env` (git-ignored — never commit secrets):

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon (public) key |
| `SUPABASE_SERVICE_ROLE_KEY` | recommended | Server-only: verifies admins, records purchases server-side |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | yes | Razorpay key ID (safe for browser) |
| `RAZORPAY_KEY_SECRET` | yes | Razorpay secret — **server only, never prefix with `NEXT_PUBLIC_`** |
| `RESEND_API_KEY` | optional | Consultation confirmations and meeting-link emails |
| `RESEND_FROM_EMAIL` | with Resend | Verified sender, e.g. `Fit Kaizen <hello@fitkaizen.com>` |
| `GOOGLE_DRIVE_*` | optional | Admin PDF uploads to Google Drive |

## 3. Create the database + security

Run **`scripts/supabase-schema.sql`** in the Supabase SQL editor. It creates all tables, enables Row Level Security, and defines policies:

- `cookbooks` / `events` / `dietplans` — public read, admin-only write
- `subscribers` — anyone may subscribe; only admins read/manage the list
- `admins` — bootstrap-insert restricted to whitelisted emails; admin-managed after
- `purchases` — users read/insert their own rows; admins read all
- `bookings` — users read/insert their own rows; admins read all
- `training_slots` — public read of published availability; admin-only write
- `training_bookings` — admin-only (client phone numbers and refund state); guest checkout writes through the server

(Optionally seed sample data with `npm run seed:supabase`.)

## 4. Run

```bash
npm run dev
```

Open http://localhost:3000

## Payments (Razorpay Standard Checkout)

Flow is fully server-amount-verified — the client never decides the price:

1. `POST /api/create-order` — looks up live cookbook prices in Supabase, applies promo codes server-side, creates a Razorpay order, returns `order_id` + `amount`.
2. Frontend opens the Razorpay modal with that `order_id`.
3. `POST /api/verify-payment` — HMAC-SHA256 verification of `order_id|payment_id`. On match, purchases are recorded (server-side when `SUPABASE_SERVICE_ROLE_KEY` is set, otherwise by the client under RLS).

Test card: `4111 1111 1111 1112`, any future date, any CVV.

## Coaching website and discovery calls

The public website follows the brand-website phase of the blueprint in `Inputs/`: **Fit Kaizen** by Saketh × Akash. It includes coach introductions, coaching goals, benefits, cookbook resources, an approved-client-story area, and consultation booking. `assets/sk.jpg` is Saketh; optimised competition photos are served from `public/images/coaching/`.

New consultation orders cost **₹299 / 29900 paise**, fixed server-side. The fee is redeemable in full against the first coaching membership. The coach applies credit manually using the booking reference before collecting the membership payment; there is no automated credit ledger yet. Attendance does not issue a cash refund. Cancellations and no-shows are non-refundable. Existing **₹199** bookings retain their original attendance-refund policy, and verification uses the amount stored on each booking.

The optional `scripts/consultation-fee-migration.sql` aligns the database default for manual inserts; the application explicitly writes ₹299 without needing this migration. It does not alter existing bookings.

### Meeting links and consultation email

Run `scripts/consultation-meeting-migration.sql` after the base schema. It adds `client_email`, `meeting_link` and `meeting_sent_at` to `training_bookings` (the table remains admin-only under RLS). The client dashboard reads a client's own consultations through `/api/member`, scoped by account id or the email captured at guest checkout.

Checkout now requires an email. After payment verification, the client receives a booking confirmation and the coaching team receives a new-booking alert. From **Admin → Training**, the coach pastes a Zoom or Google Meet URL and presses **Send to client**; the link is saved on the booking, shown on the client dashboard, and emailed.

Email needs a [Resend](https://resend.com) account: set `RESEND_API_KEY`, `RESEND_FROM_EMAIL` to a verified sender, and optionally `RESEND_REPLY_TO` and `ADMIN_NOTIFICATION_EMAIL`. Admin rows in Supabase are notified automatically. Without a Resend key, the meeting link is still saved and shown on the client dashboard; the admin console reports that email is not configured. The `onboarding@resend.dev` test sender only delivers to the Resend account owner.

`normalizeSiteContent` upgrades CMS snapshots using the old solo brand while retaining contact information and removing the old sample transformation/testimonial records. Current-brand CMS customisations remain effective. Coach bios, goals and benefits live in `src/lib/coachingContent.ts`.

Validation: `npm run build` and `node --import tsx --test scripts/consultation-policy.test.ts`.

The blueprint's later phases remain separate work: private client workout/nutrition tracking, secure assessments, invitation onboarding, leaderboards, referral rewards, recurring subscriptions, notification providers and native mobile apps. No automatic enrolment, renewal or sensitive-photo storage is advertised as operational.

## Admin access

Admins bootstrap themselves by signing in with a whitelisted Google email (configured in `src/lib/admins.ts`). Actual write access is enforced by Supabase RLS and server-side checks — the client list only decides *who may bootstrap*.

## Scripts

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run lint` — TypeScript check
- `npm run seed:supabase` — seed sample catalog data
- `npm run drive:oauth` / `npm run drive:check` — Google Drive setup & health

## Stack

- Next.js 16 (App Router) + React 19 + Tailwind v4
- Supabase (auth, Postgres, RLS, realtime)
- Razorpay (payments)
- Resend (consultation email)
- Recharts (admin analytics)

## QA and regression checks

- `npm test`: isolated tests for all five product types, server-authoritative prices/promos, captured-payment checks, ownership, idempotent purchase recording, consultation holds, cancellation races, attendance and legacy refunds. Real Supabase and Razorpay calls are replaced at the route boundaries; these tests never create live records or charges.
- `npm run test:http`: non-destructive HTTP validation and authentication checks against the running app (`APP_TEST_URL`, default `http://127.0.0.1:3001`). Requires the app's configured backend and payment environment. It does not submit valid orders or subscriptions.
- `npm run lint`: TypeScript; `npm run build`: production compilation.

The December 4 QA pass additionally exercised browser navigation, cookbook filters, signed-out library/inquiry access, resource calculators/checklists, calendar/package selection, keyboard cart dismissal and responsive image layouts. Signed-in Google OAuth, actual Razorpay checkout, email delivery and privileged admin writes still require an authenticated acceptance run. Future consultation slots must be published by an admin before visitors can book.

This pass fixed non-cookbook checkout column selection, premature newsletter success, delayed hold expiry, invalid booking dates, the confirmation/cancellation race, cart keyboard dismissal/focus, and hidden-menu keyboard focus. Results: 24 isolated tests and 12 local HTTP checks passed; the production build passed. Payment success paths use isolated service fixtures rather than a provider-hosted checkout session.

## Private member dashboards

Run `scripts/member-dashboard-migration.sql` in the Supabase SQL editor after the base schema. It adds `coaching_members`, `member_weights`, `member_photos` and the **private** `member-progress` Storage bucket. Browser clients have read-only row access restricted to their own records; all changes and photo downloads are authenticated on the server. The existing service-role environment variable is required.

Coach flow: mark the consultation attended in **Admin → Training**, then open **Admin → Members**. Select that consultation, enter the client's registered Google email, program/session name and start date, and activate the dashboard. The client must have signed in once. A signed-in consultation can only be linked to that same account; guest consultations are linked explicitly by the coach. Members can be paused or resumed, and admins can view their private progress.

Member flow: **My dashboard → Sign in with Google**. An activated member can log weight for each program day through today (IST), edit existing days without duplicates, and upload one current-calendar-month progress photo. Paused members retain read and photo-removal access but cannot add progress. Weight charts show up to 366 recent logged days; photo history shows up to 60 months. Photos require explicit private-storage consent, are capped at 5 MB, validated and resized without cropping, and have EXIF/location metadata removed. Only the owner and verified coaching admins can fetch image bytes; there are no public or signed photo URLs. Owners can remove and replace their monthly photo.

The member dashboard does not automatically activate after payment or send email invitations. Coaching enrolment is a manual decision after the consultation. Personal photos are never copied to public transformation stories.

### Daily check-ins and intentions

Run `scripts/member-checkin-migration.sql` in the Supabase SQL editor after the member dashboard migration. It adds `member_checkins` with owner/admin read access and no browser write access.

After an active member signs in, the site asks **How was your day?** once per India Standard Time day. The member chooses Motivated, Steady or Unmotivated, can add an optional note up to 280 characters, and receives one short intention. The same check-in and quote are reused for the rest of the day, including on another device, and the dashboard keeps a small recent-check-in history. Coaches can read the mood, note and quote from **Admin → Members → View progress**.

Quotes use a curated, mood-aware Fit Kaizen library by default. Set `OPENAI_API_KEY` (plus optional `OPENAI_MODEL` and `OPENAI_BASE_URL` for an OpenAI-compatible provider) to generate a personalised line instead; if the provider is missing, slow or returns an unusable answer, the curated line is saved automatically. When AI is enabled, the member's first name, mood, date and optional note are sent to that provider. Check-ins are in-app only: there are no browser notification permissions or background push schedules.

`npm test` includes member isolation, coach-only activation, attended-consultation checks, weight validation and upserts, paused access, monthly photo limits, consent, image sanitisation, private photo reads, owner-only deletion, daily check-in limits, mood/note validation, quote sanitisation and the AI-to-curated fallback.
