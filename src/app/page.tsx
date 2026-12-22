import React from "react";
import Link from "next/link";
import {
  QrCode,
  Nfc,
  BarChart3,
  Layers,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Store,
} from "lucide-react";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <NfcLogo size="md" subtitle="Smart QR & NFC" />
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Admin Sign In</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/admin/dashboard">
                Open Console
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-slate-100 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-50/70 via-white to-white py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3 py-1 text-xs font-medium text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                Dynamic QR & NFC Card Management SaaS
              </div>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                One permanent card.{" "}
                <span className="bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">
                  Infinite smart destinations.
                </span>
              </h1>
              <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
                NFC Code powers physical QR and NFC cards for restaurants, hotels,
                cafés, retail stores, and professionals. Print once, configure in
                seconds, and update destination URLs or smart landing pages anytime.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Button size="lg" asChild>
                  <Link href="/admin/dashboard">
                    Launch Admin Console
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link href="/login">Administrator Sign In</Link>
                </Button>
              </div>
            </div>

            {/* Architecture summary strip */}
            <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  icon: QrCode,
                  title: "Bulk QR Manufacturing",
                  desc: "Generate serialized Card IDs (NFC-000001+), print sheets, SVG/PNG & ZIP exports.",
                },
                {
                  icon: Nfc,
                  title: "NFC & QR Unified Routing",
                  desc: "Permanent /c/[cardId] routing with optional QR vs NFC source tracking.",
                },
                {
                  icon: Store,
                  title: "Business Landing Pages",
                  desc: "Digital menus, Google review cards, vCard business cards, and branded link hubs.",
                },
                {
                  icon: BarChart3,
                  title: "Real-Time Analytics & CRM",
                  desc: "Track scans, manage business customers, orders, payments, and PDF invoices.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h2 className="mt-4 text-sm font-semibold text-slate-950">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Security & Multi-tenant foundation */}
        <section className="py-16">
          <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-8 rounded-2xl border border-slate-200 bg-slate-50/70 px-6 py-10 sm:flex-row sm:items-center sm:px-10">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600">
                <ShieldCheck className="h-4 w-4" />
                Enterprise-Grade Security
              </div>
              <h3 className="mt-2 text-xl font-semibold text-slate-950">
                Protected activation & safe dynamic redirects
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Physical card scans never expose configuration access. Card
                activation requires an authenticated administrator session or a
                single-use cryptographic activation token.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-medium text-slate-700">
                <Layers className="h-4 w-4 text-indigo-600" />
                PostgreSQL + RLS Enabled
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <NfcLogo size="sm" />
          <p>© {new Date().getFullYear()} NFC Code. Dynamic QR & NFC Card Platform.</p>
        </div>
      </footer>
    </div>
  );
}
