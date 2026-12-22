import React from "react";
import { createClient } from "@/lib/supabase/server";
import { InvoicesClient } from "@/components/orders/invoices-client";
import type { Invoice, OrderItem, PlatformSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function InvoicesPage() {
  const supabase = await createClient();

  const [invRes, itemsRes, settingsRes] = await Promise.all([
    supabase
      .from("invoices")
      .select("*, customer:customers(*)")
      .order("created_at", { ascending: false }),
    supabase.from("order_items").select("*"),
    supabase.from("platform_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const item of (itemsRes.data as OrderItem[]) ?? []) {
    const arr = itemsByOrder.get(item.order_id) || [];
    arr.push(item);
    itemsByOrder.set(item.order_id, arr);
  }

  const enriched = ((invRes.data as Invoice[]) ?? []).map((inv) => ({
    ...inv,
    items: itemsByOrder.get(inv.order_id) || [],
  }));

  return (
    <InvoicesClient
      invoices={enriched}
      settings={(settingsRes.data as PlatformSettings) ?? null}
    />
  );
}
