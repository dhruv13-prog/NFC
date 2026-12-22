import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OrderDetailClient } from "@/components/orders/order-detail-client";
import type {
  Invoice,
  Order,
  OrderItem,
  Payment,
  PlatformSettings,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [orderRes, itemsRes, payRes, invRes, settingsRes] = await Promise.all([
    supabase
      .from("orders")
      .select("*, customer:customers(*)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("order_items")
      .select("*, card:cards(id, card_code)")
      .eq("order_id", id),
    supabase
      .from("payments")
      .select("*")
      .eq("order_id", id)
      .order("paid_at", { ascending: false }),
    supabase
      .from("invoices")
      .select("*")
      .eq("order_id", id)
      .maybeSingle(),
    supabase
      .from("platform_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (!orderRes.data) {
    notFound();
  }

  return (
    <OrderDetailClient
      order={orderRes.data as Order}
      items={(itemsRes.data as OrderItem[]) ?? []}
      payments={(payRes.data as Payment[]) ?? []}
      invoice={(invRes.data as Invoice) ?? null}
      settings={(settingsRes.data as PlatformSettings) ?? null}
    />
  );
}
