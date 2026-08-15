# Turno

**Multi-tenant appointment booking for barbershops, salons and clinics.**
Customers find a shop, pick a time, and book in a few taps — no account, no
app install. Shop owners get one link to share and a calendar that stays
correct.

Built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, and
**Firebase (Firestore + Auth)** — and deliberately kept inside the Firebase
free tier (no Storage, no Cloud Functions).

> **Live demo:** _add your Vercel URL here after deploying_
> **Try booking:** open the homepage → pick any shop → Service → Who → When.

---

## What it does

**For customers (no sign-up):**

- Browse a searchable directory of shops on the homepage — filter by name,
  location, or category (barbershop, salon, dental, other).
- Open a shop, choose a service and staff member, pick a date from a month
  calendar, and grab an open time slot.
- Book with just a name and mobile number, and get a reference code.

**For shop owners:**

- A guided multi-step sign-up that creates the business, a first staff member,
  and a starter service menu.
- A dashboard to run the day: mark appointments done / no-show / cancelled.
- Manage services (duration, turnaround, price), staff (per-person weekly
  hours), and booking settings (slot spacing, lead time, open/closed).

---

## Why it's interesting (engineering highlights)

This is a small app that solves a few genuinely tricky problems the way a
production system would.

**Double-booking is impossible, by construction.** Two customers tapping
*10:00 AM* at the same instant can't both win. Each booking is written in a
Firestore **transaction** over one lock document per occupied slot; the second
transaction sees an existing lock, writes nothing, and that customer is asked
to pick again. See `src/lib/booking.ts`.

**The public availability grid leaks no customer data.** Availability is
computed from `slotLocks` — documents that say only *"this 15 minutes is spoken
for"*, with no name or number. Customer details live in `appointments`, which
is owner-read-only. That single decision is what lets the booking page be
publicly readable while staying privacy-safe. See `firestore.rules`.

**Timezone-correct scheduling with no date library.** All scheduling is reasoned
about in the *shop's* wall clock, then stored as absolute instants, using a
small set of `Intl.DateTimeFormat`-based helpers that handle DST edges — zero
third-party date dependencies. See `src/lib/time.ts`.

**One engine, many verticals.** A haircut, a balayage, and a dental cleaning are
all "a service of some duration assigned to a staff member." What differs is
configuration, not schema — so barbershops, salons, and clinics share one
booking engine.

**Booking logic is UI-agnostic.** Every scheduling operation lives in
`src/lib/booking.ts` with the pure availability maths in
`src/lib/availability.ts` — no React, no Firestore inside the calculations. A
future Messenger bot or walk-in tablet can call `getAvailability()` and
`createBooking()` exactly the way the web UI does.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, React 19) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS with semantic design tokens |
| Data & Auth | Firebase Firestore + Firebase Auth (Email/Password) |
| Hosting | Vercel |

**Design system.** Tokens live in `src/app/globals.css` (`:root`) and are
surfaced to Tailwind in `tailwind.config.ts`. Components only use semantic names
(`bg-paper`, `text-muted`, `border-line`), so retheming is one file. Type:
Fraunces (display) / Archivo (UI) / JetBrains Mono (times, prices, codes). All
text pairs verified at WCAG AA or better.

---

## Data model

```
slugs/{slug}                          → { businessId, ownerUid }   (public pointer)
businesses/{bid}                        name, slug, vertical, timezone,
                                        slotInterval, leadTimeMin, horizonDays,
                                        published, ownerUid
  services/{id}                         name, durationMin, bufferMin, price,
                                        staffIds[], active
  staff/{id}                            name, role, hours{0..6:[{start,end}]}, active
  blocks/{id}                           staffId, startAt, endAt   (time off)
  appointments/{id}                     customer, service, staff, startAt, endAt,
                                        status, code            [owner-read only]
  slotLocks/{staffId}__{yyyymmdd-hhmm}  staffId, slotKey, appointmentId, expiresAt
                                                                [publicly readable]
```

---

## Routes

| Route | Who | What |
|---|---|---|
| `/` | public | Shop directory with search + category filters |
| `/[slug]` | public | The booking flow — service → staff → date/time → details |
| `/register` | public | Multi-step shop sign-up |
| `/login` | owners | Sign in |
| `/dashboard` | owners | Day schedule; mark done / no-show / cancel |
| `/dashboard/services` | owners | Services, durations, turnaround, prices |
| `/dashboard/staff` | owners | Staff and per-person weekly hours |
| `/dashboard/settings` | owners | Booking link, slot spacing, lead time, open/closed |

---

## Run it locally

**Prerequisites:** Node 18+ and a Firebase project with Firestore and
Email/Password auth enabled.

```bash
git clone https://github.com/aminotreniel/Turno.git
cd Turno
npm install
cp .env.local.example .env.local   # then fill in your Firebase web config
npm run dev                         # http://localhost:3000
```

Deploy the security rules and enable auth once per Firebase project:

```bash
npm i -g firebase-tools
firebase login
firebase deploy --only firestore:rules --project <your-project-id>
```

Then enable **Email/Password** under Authentication → Sign-in method in the
Firebase console.

**Optional demo data** (creates a spread of published shops so the directory
isn't empty):

```bash
node scripts/seed-dummy.mjs demo-shops@example.com somepassword
```

---

## Deploy to Vercel

1. Push this repo to GitHub.
2. In [Vercel](https://vercel.com/new), **Import** the repository (Next.js is
   auto-detected — no build settings to change).
3. Add the environment variables from `.env.local.example` under
   **Settings → Environment Variables** (all are `NEXT_PUBLIC_*`).
4. Deploy. After the first deploy, add your `*.vercel.app` domain under Firebase
   **Authentication → Settings → Authorized domains**.

---

## Project structure

```
src/
  app/
    page.tsx              Shop directory (homepage)
    [slug]/               Public booking flow
    register/             Multi-step shop sign-up
    login/                Owner sign-in
    dashboard/            Owner dashboard + settings/services/staff
    layout.tsx            Fonts, metadata, auth provider
    icon.svg             Favicon (the "T." wordmark)
  components/ui.tsx        Buttons, fields, notices, spinner, wordmark
  lib/
    booking.ts            All scheduling reads/writes (UI-agnostic)
    availability.ts       Pure slot-computation engine
    time.ts               Timezone-correct date/time helpers
    account.ts            Sign-up + slug helpers
    firebase.ts           Firebase init
    auth.tsx              Auth context
    types.ts              Domain types
scripts/                  Seed scripts
firestore.rules           Security rules
```

---

## Roadmap

- **SMS reminders** — the free tier has no scheduler; point an external
  automation (e.g. n8n) at the `appointments` collection to send tomorrow's
  reminders.
- **Customer-facing cancel/reschedule** — lookup by phone + code (needs a small
  rule change, since appointments are owner-read-only today).
- **Dental patient records** — deliberately out of scope on v1 (health data
  under the Data Privacy Act); build as a paid module later.

---

Made in Cebu. 🇵🇭
