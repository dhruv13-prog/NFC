"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  QrCode,
  Nfc,
  Users,
  Smartphone,
  Info,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Card as UiCard,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CardScanEvent, Customer } from "@/types/database";

interface AnalyticsClientProps {
  events: CardScanEvent[];
  customers: Pick<Customer, "id" | "business_name">[];
  initialCustomerId: string;
}

const COLORS = ["#4F46E5", "#0EA5E9", "#10B981", "#F59E0B", "#94A3B8"];

export function AnalyticsClient({
  events,
  customers,
  initialCustomerId,
}: AnalyticsClientProps) {
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");
  const [customerId, setCustomerId] = useState<string>(initialCustomerId);

  const filtered = useMemo(() => {
    const cutoff =
      range === "all"
        ? 0
        : Date.now() -
          (range === "7d" ? 7 : range === "30d" ? 30 : 90) * 86_400_000;

    return events.filter((ev) => {
      if (customerId !== "all" && ev.customer_id !== customerId) return false;
      if (cutoff > 0 && new Date(ev.scanned_at).getTime() < cutoff) return false;
      return true;
    });
  }, [events, range, customerId]);

  const totalScans = filtered.length;
  const uniqueVisitors = useMemo(() => {
    const set = new Set<string>();
    for (const ev of filtered) {
      if (ev.visitor_hash) set.add(ev.visitor_hash);
    }
    return set.size;
  }, [filtered]);

  const qrCount = filtered.filter((e) => e.traffic_source === "qr").length;
  const nfcCount = filtered.filter((e) => e.traffic_source === "nfc").length;
  const directCount = filtered.filter(
    (e) => e.traffic_source === "direct"
  ).length;

  const dailySeries = useMemo(() => {
    const map = new Map<
      string,
      { date: string; qr: number; nfc: number; direct: number }
    >();
    const ordered = [...filtered].sort((a, b) =>
      a.scanned_at.localeCompare(b.scanned_at)
    );
    for (const ev of ordered) {
      const day = ev.scanned_at.slice(0, 10);
      if (!map.has(day)) {
        map.set(day, { date: day.slice(5), qr: 0, nfc: 0, direct: 0 });
      }
      const entry = map.get(day)!;
      if (ev.traffic_source === "qr") entry.qr += 1;
      else if (ev.traffic_source === "nfc") entry.nfc += 1;
      else entry.direct += 1;
    }
    return Array.from(map.values());
  }, [filtered]);

  const deviceSeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of filtered) {
      map.set(ev.device_type, (map.get(ev.device_type) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value], idx) => ({
      name,
      value,
      color: COLORS[idx % COLORS.length],
    }));
  }, [filtered]);

  const browserSeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const ev of filtered) {
      const b = ev.browser || "Unknown";
      map.set(b, (map.get(b) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([browser, count]) => ({ browser, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [filtered]);

  const topCards = useMemo(() => {
    const map = new Map<
      string,
      {
        cardId: string;
        cardCode: string;
        total: number;
        qr: number;
        nfc: number;
        direct: number;
      }
    >();
    for (const ev of filtered) {
      if (!map.has(ev.card_code)) {
        map.set(ev.card_code, {
          cardId: ev.card_id,
          cardCode: ev.card_code,
          total: 0,
          qr: 0,
          nfc: 0,
          direct: 0,
        });
      }
      const row = map.get(ev.card_code)!;
      row.total += 1;
      if (ev.traffic_source === "qr") row.qr += 1;
      else if (ev.traffic_source === "nfc") row.nfc += 1;
      else row.direct += 1;
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 15);
  }, [filtered]);

  const customerMap = useMemo(
    () => new Map(customers.map((c) => [c.id, c.business_name])),
    [customers]
  );

  const customerStats = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; total: number; qr: number; nfc: number }
    >();
    for (const ev of filtered) {
      if (!ev.customer_id) continue;
      if (!map.has(ev.customer_id)) {
        map.set(ev.customer_id, {
          id: ev.customer_id,
          name: customerMap.get(ev.customer_id) || "Customer",
          total: 0,
          qr: 0,
          nfc: 0,
        });
      }
      const row = map.get(ev.customer_id)!;
      row.total += 1;
      if (ev.traffic_source === "qr") row.qr += 1;
      else if (ev.traffic_source === "nfc") row.nfc += 1;
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [filtered, customerMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Analytics & Scan Tracking
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time QR scans, NFC tap events, unique visitor estimates, and
            device insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-40"
            value={range}
            onChange={(e) =>
              setRange(e.target.value as "7d" | "30d" | "90d" | "all")
            }
          >
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
            <option value="90d">Last 90 Days</option>
            <option value="all">All Time</option>
          </Select>
          <Select
            className="w-52"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Privacy & Attribution Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-xs text-indigo-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <p>
          <strong>Accurate Attribution & Privacy:</strong> QR vs NFC traffic is
          separated only when cards use dedicated tracking URLs (
          <code className="font-mono">/c/[cardId]?src=nfc</code> for NFC chips and{" "}
          <code className="font-mono">/c/[cardId]</code> or{" "}
          <code className="font-mono">?src=qr</code> for QR). Unique visitors are
          estimated using a daily rotating hash without storing personal data or
          precise location.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <UiCard className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Events</span>
            <BarChart3 className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {totalScans}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Est. Unique Visitors</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {uniqueVisitors}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>QR Scans</span>
            <QrCode className="h-4 w-4 text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {qrCount}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>NFC Taps</span>
            <Nfc className="h-4 w-4 text-cyan-600" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {nfcCount}
          </p>
        </UiCard>
        <UiCard className="p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Direct / Untagged</span>
            <Smartphone className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-2 text-2xl font-semibold text-slate-950">
            {directCount}
          </p>
        </UiCard>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No scan events in this period"
          description="Once physical QR codes or NFC cards are scanned, real-time device, source, and card analytics will populate here."
        />
      ) : (
        <>
          <div className="grid gap-5 lg:grid-cols-12">
            <UiCard className="lg:col-span-8">
              <CardHeader>
                <CardTitle>Daily Traffic Trend</CardTitle>
                <CardDescription>
                  QR scans, NFC taps, and direct visits over time
                </CardDescription>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="qr"
                      name="QR"
                      stroke="#4F46E5"
                      fill="#E0E7FF"
                    />
                    <Area
                      type="monotone"
                      dataKey="nfc"
                      name="NFC"
                      stroke="#0EA5E9"
                      fill="#E0F2FE"
                    />
                    <Area
                      type="monotone"
                      dataKey="direct"
                      name="Direct"
                      stroke="#94A3B8"
                      fill="#F1F5F9"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </UiCard>

            <UiCard className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Device Types</CardTitle>
                <CardDescription>Mobile vs tablet vs desktop</CardDescription>
              </CardHeader>
              <CardContent className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={deviceSeries}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="45%"
                      innerRadius={48}
                      outerRadius={76}
                    >
                      {deviceSeries.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </UiCard>
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <UiCard className="lg:col-span-5">
              <CardHeader>
                <CardTitle>Browsers</CardTitle>
              </CardHeader>
              <CardContent className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={browserSeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="browser" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Visits" fill="#6366F1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </UiCard>

            <UiCard className="lg:col-span-7">
              <CardHeader>
                <CardTitle>Most Scanned Cards</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Card ID</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>QR</TableHead>
                      <TableHead>NFC</TableHead>
                      <TableHead>Direct</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topCards.map((row) => (
                      <TableRow key={row.cardCode}>
                        <TableCell>
                          <Link
                            href={`/admin/cards/${row.cardId}`}
                            className="font-mono text-xs font-semibold text-indigo-700 hover:underline"
                          >
                            {row.cardCode}
                          </Link>
                        </TableCell>
                        <TableCell className="font-semibold">
                          {row.total}
                        </TableCell>
                        <TableCell>{row.qr}</TableCell>
                        <TableCell>{row.nfc}</TableCell>
                        <TableCell>{row.direct}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </UiCard>
          </div>

          {customerStats.length > 0 && (
            <UiCard>
              <CardHeader>
                <CardTitle>Customer Analytics</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Business Customer</TableHead>
                      <TableHead>Total Visits</TableHead>
                      <TableHead>QR</TableHead>
                      <TableHead>NFC</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerStats.map((cs) => (
                      <TableRow key={cs.id}>
                        <TableCell>
                          <Link
                            href={`/admin/customers/${cs.id}`}
                            className="font-medium text-slate-900 hover:text-indigo-600"
                          >
                            {cs.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge>{cs.total}</Badge>
                        </TableCell>
                        <TableCell>{cs.qr}</TableCell>
                        <TableCell>{cs.nfc}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </UiCard>
          )}
        </>
      )}
    </div>
  );
}
