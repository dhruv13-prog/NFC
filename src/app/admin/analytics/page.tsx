import React from "react";
import { createClient } from "@/lib/supabase/server";
import { AnalyticsClient } from "@/components/analytics/analytics-client";
import type { CardScanEvent, Customer } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string }>;
}) {
  const { customer } = await searchParams;
  const supabase = await createClient();

  const [eventsRes, custRes] = await Promise.all([
    supabase
      .from("card_scan_events")
      .select("*")
      .order("scanned_at", { ascending: false })
      .limit(2000),
    supabase
      .from("customers")
      .select("id, business_name")
      .order("business_name", { ascending: true }),
  ]);

  return (
    <AnalyticsClient
      events={(eventsRes.data as CardScanEvent[]) ?? []}
      customers={
        (custRes.data as Pick<Customer, "id" | "business_name">[]) ?? []
      }
      initialCustomerId={customer || "all"}
    />
  );
}
