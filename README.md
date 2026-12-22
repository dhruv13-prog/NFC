# NFC Code — Dynamic QR & NFC Card Management SaaS Platform

**NFC Code** is a production-oriented Next.js + Supabase SaaS platform for generating serialized dynamic QR codes, manufacturing physical QR/NFC cards, configuring destinations, managing business customers, tracking real-time scans, and recording sales orders and PDF invoices.

---

## Core Capabilities

- **Dynamic QR Routing (`/c/[cardId]`)**: Permanent serialized URLs (`NFC-000001`, `NFC-000002`, ...) that stay immutable after physical printing. Automatically routes active cards, redirects unassigned cards to `/setup/[cardId]`, deactivated cards to `/inactive`, and unknown IDs to `/404`.
- **Secure Card Setup & Activation (`/setup/[cardId]`)**: Scanning a blank card never exposes configuration permissions to anonymous visitors. Requires an authenticated administrator session or a cryptographic single-use activation token.
- **Bulk QR Generator (`/admin/cards/generate`)**: Atomic PostgreSQL batch generation (1 to 1,000 cards), live preview, PNG/SVG downloads, bulk ZIP bundles, CSV manifests, and printable 3-column production sheets.
- **Card Inventory & NFC Programming (`/admin/cards`, `/admin/cards/[id]`)**: Full 12-stage lifecycle tracking (`generated` through `sold` / `archived`), bulk status updates, Web NFC writing on supported Android Chrome devices, external NFC writer workflow, and complete audit history.
- **Customer CRM (`/admin/customers`)**: Manage restaurants, cafés, hotels, retail stores, and professionals with multi-card assignment, customer scan analytics, sales history, and CSV export.
- **Landing Page Builder (`/admin/landing-pages`, `/p/[slug]`)**: Mobile-first templates for Google Review Cards, Digital Menus, Digital Business Cards (with `.vcf` vCard download), and custom link hubs with live mobile preview.
- **Analytics (`/admin/analytics`)**: Real database scan tracking with privacy-preserving daily rotating visitor hashes, device/browser insights, and honest QR (`?src=qr`) vs NFC (`?src=nfc`) attribution.
- **Sales, Orders & Invoices (`/admin/orders`, `/admin/invoices`)**: Multi-item order creation, automatic card assignment & `sold` status updates, payment recording, delivery tracking, and client-side PDF invoice downloads.

---

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Recharts
- **Backend & Database**: Supabase (PostgreSQL, Auth, Row Level Security, Storage)
- **Utilities**: `qrcode`, `jszip`, `jspdf`, `zod`, `sonner`

---

## 1. Local Development Setup

### Prerequisites
- Node.js 20+ (`v24.x` tested)
- A Supabase project ([supabase.com](https://supabase.com))

### Install Dependencies
```bash
npm install
```

### Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase credentials:
```bash
cp .env.example .env.local
```

Required variables in `.env.local`:
```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
ANALYTICS_HASH_SALT=random-32-char-secret
```

> **Security Warning:** Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`. It must stay server-only.

---

## 2. Supabase Database Setup

Run the SQL migration files in `supabase/migrations/` in exact order via the **Supabase SQL Editor** (or Supabase CLI):

1. `supabase/migrations/001_initial_schema.sql` — Creates all 15 PostgreSQL tables, sequences, indexes, triggers, and singleton `platform_settings`.
2. `supabase/migrations/002_rls_and_functions.sql` — Creates `private.is_admin()`, auth user profile trigger, atomic `generate_card_batch` RPC, and Row Level Security policies across all 15 tables.
3. `supabase/migrations/003_storage_buckets.sql` — Creates the `nfc-assets` public bucket and admin-only upload/update/delete policies.

### Bootstrap Your First Administrator Account
1. **Google Sign-In / Sign-Up (Recommended)**:
   - In **Supabase Dashboard → Authentication → Providers → Google**, toggle **Google** ON and enter your Google Cloud OAuth Client ID & Client Secret.
   - Add your Vercel / local callback URL to Google Cloud Console Authorized Redirect URIs: `https://payaxsuzpvzjwljbmlvt.supabase.co/auth/callback`
   - Add your Google email to `ADMIN_EMAILS` in `.env.local` and Vercel Environment Variables (e.g. `ADMIN_EMAILS=you@gmail.com`), OR promote your profile via SQL after first login.
2. **Email/Password Admin (Optional)**:
   - In the Supabase Dashboard, go to **Authentication → Users → Add User** and create your admin email + password, then run:
   ```sql
   UPDATE public.profiles
   SET role = 'admin', full_name = 'Platform Owner'
   WHERE email = 'your-admin@example.com';
   ```
3. Visit `/login` and click **Continue with Google**.

---

## 3. Running Locally

```bash
npm run dev
```

Open `http://localhost:3000`.

### Production Build & Typecheck
```bash
npm run typecheck
npm run lint
npm run build
```

---

## 4. Vercel Deployment Instructions

1. Push this repository to GitHub / GitLab / Bitbucket.
2. Import the repository into [Vercel](https://vercel.com).
3. Add the environment variables from `.env.example` in Vercel Project Settings:
   - `NEXT_PUBLIC_APP_URL` = `https://your-production-domain.com`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ANALYTICS_HASH_SALT`
4. In **Supabase → Authentication → URL Configuration**, add your production domain to **Site URL** and **Redirect URLs** (`https://your-production-domain.com/auth/callback`).
5. Deploy, then sign in to `/admin/settings` and update **Primary Platform Domain** to `https://your-production-domain.com` so newly generated QR & NFC URLs embed your live domain.

---

## 5. NFC Card Programming Workflow

- Every card receives both a permanent QR URL (`/c/NFC-000001`) and an NFC tracking URL (`/c/NFC-000001?src=nfc`).
- On Android Chrome devices with Web NFC enabled, `/admin/cards/[id]` lets you write the NDEF URI record directly onto NTAG213/215/216 cards.
- On desktop or iOS browsers, use an external NFC writer app (such as **NFC Tools**) to write the card's NFC tracking URL, then mark the card **Written → Tested → Ready for Sale** inside NFC Code.

---

## 6. Verification & Testing Checklist

1. **Auth Protection**: Visit `/admin/dashboard` while logged out → redirects to `/login`.
2. **QR Batch Generation**: Open `/admin/cards/generate`, generate 10 cards → verify sequential IDs (`NFC-000001`..`NFC-000010`), PNG/SVG download, ZIP bundle, CSV export, and printable sheet.
3. **Unassigned Card Scan**: Open `/c/NFC-000001` in an incognito browser → redirects to `/setup/NFC-000001` with configuration locked behind admin login or one-time token.
4. **Activation & Live Redirect**: Sign in, assign a destination URL or `/p/[slug]` landing page, activate `NFC-000001`, then visit `/c/NFC-000001` → redirects to destination and logs a real scan event in `/admin/analytics`.
5. **Deactivation & 404**: Deactivate a card → `/c/NFC-000001` redirects to `/inactive`; visit `/c/NFC-999999` → renders custom 404.
6. **CRM, Orders & PDF Invoice**: Add a customer in `/admin/customers`, create an order in `/admin/orders` linking inventory cards, verify cards flip to `sold`, and download the PDF invoice.
