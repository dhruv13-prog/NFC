import React from "react";
import Link from "next/link";
import {
  CreditCard,
  Package,
  CheckCircle2,
  ShoppingBag,
  HelpCircle,
  Users,
  QrCode,
  Nfc,
  Eye,
  Plus,
  Activity,
  ArrowUpRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  DashboardCharts,
  type DailyScanPoint,
  type ActivationTrendPoint,
  type PopularCardPoint,
  type CustomerGrowthPoint,
  type TrafficSlice,
} from "@/components/dashboard/dashboard-charts";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const fourteenDaysAgo = new Date();
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [
    cardsRes,
    customersRes,
    scansRes,
    landingPagesRes,
    activityRes,
  ] = await Promise.all([
    supabase
      .from("cards")
      .select("id, card_code, status, customer_id, activated_at, created_at"),
    supabase
      .from("customers")
      .select("id, status, created_at"),
    supabase
      .from("card_scan_events")
      .select("id, card_code, traffic_source, event_type, scanned_at"),
    supabase
      .from("landing_pages")
      .select("id, view_count"),
    supabase
      .from("card_activity_logs")
      .select("id, card_id, card_code, action, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(12),
  ]);

  const cards = cardsRes.data ?? [];
  const customers = customersRes.data ?? [];
  const scans = scansRes.data ?? [];
  const landingPages = landingPagesRes.data ?? [];
  const activities = activityRes.data ?? [];

  const totalGenerated = cards.length;
  const inStockCount = cards.filter((c) =>
    ["generated", "printed", "blank", "nfc_written", "tested", "ready_for_sale"].includes(
      c.status
    )
  ).length;
  const activatedCount = cards.filter(
    (c) => c.status === "activated" || c.activated_at !== null
  ).length;
  const soldCount = cards.filter((c) => c.status === "sold").length;
  const unassignedCount = cards.filter((c) => !c.customer_id).length;
  const activeCustomersCount = customers.filter(
    (c) => c.status === "active"
  ).length;

  const totalQrScans = scans.filter((s) => s.traffic_source === "qr").length;
  const totalNfcVisits = scans.filter((s) => s.traffic_source === "nfc").length;
  const totalDirectVisits = scans.filter(
    (s) => s.traffic_source === "direct"
  ).length;
  const totalLandingViews = landingPages.reduce(
    (sum, p) => sum + (p.view_count || 0),
    0
  );

  // Build 14-day timeline maps
  const dayKeys: string[] = [];
  const scanMap = new Map<string, DailyScanPoint>();
  const activationMap = new Map<string, ActivationTrendPoint>();

  for (let i = 0; i < 14; i++) {
    const d = new Date(fourteenDaysAgo);
    d.setDate(fourteenDaysAgo.getDate() + i);
    const isoDay = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    dayKeys.push(isoDay);
    scanMap.set(isoDay, { date: label, qr: 0, nfc: 0, direct: 0, total: 0 });
    activationMap.set(isoDay, { date: label, activated: 0 });
  }

  const cardCounts = new Map<string, number>();

  for (const ev of scans) {
    const day = ev.scanned_at?.slice(0, 10);
    if (day && scanMap.has(day)) {
      const point = scanMap.get(day)!;
      if (ev.traffic_source === "qr") point.qr += 1;
      else if (ev.traffic_source === "nfc") point.nfc += 1;
      else point.direct += 1;
      point.total += 1;
    }
    if (ev.card_code) {
      cardCounts.set(ev.card_code, (cardCounts.get(ev.card_code) || 0) + 1);
    }
  }

  for (const card of cards) {
    const day = card.activated_at?.slice(0, 10);
    if (day && activationMap.has(day)) {
      activationMap.get(day)!.activated += 1;
    }
  }

  const popularCards: PopularCardPoint[] = Array.from(cardCounts.entries())
    .map(([cardCode, count]) => ({ cardCode, scans: count }))
    .sort((a, b) => b.scans - a.scans)
    .slice(0, 6);

  // Build last 6 months customer growth
  const monthBuckets = new Map<string, CustomerGrowthPoint>();
  const now = new Date();
  for (let m = 5; m >= 0; m--) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
    monthBuckets.set(key, { month: label, customers: 0 });
  }
  for (const cust of customers) {
    const key = cust.created_at?.slice(0, 7);
    if (key && monthBuckets.has(key)) {
      monthBuckets.get(key)!.customers += 1;
    }
  }

  const trafficSplit: TrafficSlice[] = [
    { name: "QR Scans", value: totalQrScans, color: "#4F46E5" },
    { name: "NFC Taps", value: totalNfcVisits, color: "#0EA5E9" },
    { name: "Direct / Untagged", value: totalDirectVisits, color: "#94A3B8" },
  ];

  const kpis = [
    {
      label: "Total Cards Generated",
      value: totalGenerated,
      icon: CreditCard,
      accent: "text-indigo-600 bg-indigo-50",
    },
    {
      label: "Cards in Stock",
      value: inStockCount,
      icon: Package,
      accent: "text-sky-600 bg-sky-50",
    },
    {
      label: "Cards Activated",
      value: activatedCount,
      icon: CheckCircle2,
      accent: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Cards Sold",
      value: soldCount,
      icon: ShoppingBag,
      accent: "text-green-600 bg-green-50",
    },
    {
      label: "Cards Unassigned",
      value: unassignedCount,
      icon: HelpCircle,
      accent: "text-amber-600 bg-amber-50",
    },
    {
      label: "Active Customers",
      value: activeCustomersCount,
      icon: Users,
      accent: "text-blue-600 bg-blue-50",
    },
    {
      label: "Total QR Scans",
      value: totalQrScans,
      icon: QrCode,
      accent: "text-violet-600 bg-violet-50",
    },
    {
      label: "Total NFC Visits",
      value: totalNfcVisits,
      icon: Nfc,
      accent: "text-cyan-600 bg-cyan-50",
    },
    {
      label: "Landing Page Views",
      value: totalLandingViews,
      icon: Eye,
      accent: "text-fuchsia-600 bg-fuchsia-50",
    },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Live overview of card manufacturing, activations, customers, and scan traffic.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" asChild>
            <Link href="/admin/customers">Add Customer</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/cards/generate">
              <Plus className="h-4 w-4" />
              Generate QR Codes
            </Link>
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="transition-shadow hover:shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    {item.label}
                  </span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${item.accent}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-950">
                  {item.value.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Analytics Charts */}
      <DashboardCharts
        dailyScans={dayKeys.map((k) => scanMap.get(k)!)}
        activationTrends={dayKeys.map((k) => activationMap.get(k)!)}
        popularCards={popularCards}
        customerGrowth={Array.from(monthBuckets.values())}
        trafficSplit={trafficSplit}
      />

      {/* Recent Activity */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Platform Activity</CardTitle>
            <CardDescription>
              Audit trail of generated cards, activations, URL changes, and sales
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/cards">
              View Inventory
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {activities.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity logged yet"
              description="Generate your first QR batch or add a business customer to see live operational events here."
              action={
                <Button size="sm" asChild>
                  <Link href="/admin/cards/generate">Generate First Batch</Link>
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {activities.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {act.action}
                    </Badge>
                    <span className="text-sm text-slate-800">{act.summary}</span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    {act.card_id && act.card_code && (
                      <Link
                        href={`/admin/cards/${act.card_id}`}
                        className="font-mono font-medium text-indigo-600 hover:underline"
                      >
                        {act.card_code}
                      </Link>
                    )}
                    <span>{formatDateTime(act.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
