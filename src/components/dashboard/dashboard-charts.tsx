"use client";

import React from "react";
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface DailyScanPoint {
  date: string;
  qr: number;
  nfc: number;
  direct: number;
  total: number;
}

export interface ActivationTrendPoint {
  date: string;
  activated: number;
}

export interface PopularCardPoint {
  cardCode: string;
  scans: number;
}

export interface CustomerGrowthPoint {
  month: string;
  customers: number;
}

export interface TrafficSlice {
  name: string;
  value: number;
  color: string;
}

interface DashboardChartsProps {
  dailyScans: DailyScanPoint[];
  activationTrends: ActivationTrendPoint[];
  popularCards: PopularCardPoint[];
  customerGrowth: CustomerGrowthPoint[];
  trafficSplit: TrafficSlice[];
}

function EmptyChartMessage({ text }: { text: string }) {
  return (
    <div className="flex h-[220px] items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center text-xs text-slate-500">
      {text}
    </div>
  );
}

export function DashboardCharts({
  dailyScans,
  activationTrends,
  popularCards,
  customerGrowth,
  trafficSplit,
}: DashboardChartsProps) {
  const hasTraffic = trafficSplit.some((s) => s.value > 0);
  const hasScans = dailyScans.some((d) => d.total > 0);
  const hasActivations = activationTrends.some((a) => a.activated > 0);
  const hasPopular = popularCards.length > 0;
  const hasCustomers = customerGrowth.some((c) => c.customers > 0);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* QR & Total Scans Over Time */}
      <Card className="lg:col-span-8">
        <CardHeader>
          <CardTitle>QR & NFC Scans Over Time</CardTitle>
          <CardDescription>
            Daily card scan and tap volume across the last 14 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasScans ? (
            <EmptyChartMessage text="No scan events recorded yet. Scans on /c/[cardId] will chart here automatically." />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyScans}>
                  <defs>
                    <linearGradient id="qrGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="nfcGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Area
                    type="monotone"
                    dataKey="qr"
                    name="QR Scans"
                    stroke="#4F46E5"
                    strokeWidth={2}
                    fill="url(#qrGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="nfc"
                    name="NFC Taps"
                    stroke="#0EA5E9"
                    strokeWidth={2}
                    fill="url(#nfcGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="direct"
                    name="Untagged / Direct"
                    stroke="#94A3B8"
                    strokeWidth={1.5}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* QR vs NFC Traffic */}
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>QR vs NFC Traffic</CardTitle>
          <CardDescription>
            Attributed via separate QR & NFC tracking URLs
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasTraffic ? (
            <EmptyChartMessage text="No traffic recorded yet. QR (?src=qr) and NFC (?src=nfc) splits appear here." />
          ) : (
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={trafficSplit.filter((s) => s.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {trafficSplit
                      .filter((s) => s.value > 0)
                      .map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Card Activation Trends */}
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Card Activation Trends</CardTitle>
          <CardDescription>Cards activated over the last 14 days</CardDescription>
        </CardHeader>
        <CardContent>
          {!hasActivations ? (
            <EmptyChartMessage text="No card activations yet. Activated cards will appear in this trend chart." />
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activationTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="activated"
                    name="Activated Cards"
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Most Popular Cards */}
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Most Popular Cards</CardTitle>
          <CardDescription>Top cards ranked by recorded visits</CardDescription>
        </CardHeader>
        <CardContent>
          {!hasPopular ? (
            <EmptyChartMessage text="No card traffic recorded yet." />
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={popularCards} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis
                    type="category"
                    dataKey="cardCode"
                    width={84}
                    tick={{ fontSize: 11, fill: "#334155" }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="scans"
                    name="Total Visits"
                    fill="#6366F1"
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Customer Growth */}
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle>Customer Growth</CardTitle>
          <CardDescription>New business customers added by month</CardDescription>
        </CardHeader>
        <CardContent>
          {!hasCustomers ? (
            <EmptyChartMessage text="No customers added yet. Add businesses in Customers CRM." />
          ) : (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={customerGrowth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "10px",
                      borderColor: "#E2E8F0",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="customers"
                    name="New Customers"
                    stroke="#2563EB"
                    fill="#DBEAFE"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
