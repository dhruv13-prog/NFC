import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CustomerDetailClient } from "@/components/customers/customer-detail-client";
import type { Card, Customer, Order } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [
    custRes,
    assignedRes,
    unassignedRes,
    ordersRes,
    scansRes,
    settingsRes,
  ] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("cards")
      .select("*")
      .eq("customer_id", id)
      .order("card_code", { ascending: true }),
    supabase
      .from("cards")
      .select("id, card_code, card_type, status")
      .is("customer_id", null)
      .order("card_code", { ascending: true })
      .limit(200),
    supabase
      .from("orders")
      .select("*")
      .eq("customer_id", id)
      .order("ordered_at", { ascending: false }),
    supabase
      .from("card_scan_events")
      .select("id, traffic_source")
      .eq("customer_id", id),
    supabase
      .from("platform_settings")
      .select("currency_symbol")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (!custRes.data) {
    notFound();
  }

  const scans = scansRes.data ?? [];
  const qrScans = scans.filter((s) => s.traffic_source === "qr").length;
  const nfcScans = scans.filter((s) => s.traffic_source === "nfc").length;

  return (
    <CustomerDetailClient
      customer={custRes.data as Customer}
      assignedCards={(assignedRes.data as Card[]) ?? []}
      unassignedCards={
        (unassignedRes.data as Pick<
          Card,
          "id" | "card_code" | "card_type" | "status"
        >[]) ?? []
      }
      orders={(ordersRes.data as Order[]) ?? []}
      totalScans={scans.length}
      qrScans={qrScans}
      nfcScans={nfcScans}
      currencySymbol={settingsRes.data?.currency_symbol || "₹"}
    />
  );
}
