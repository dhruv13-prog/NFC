import React from "react";
import { createClient } from "@/lib/supabase/server";
import { OrdersClient } from "@/components/orders/orders-client";
import type { Card, Customer, Order } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const supabase = await createClient();

  const [ordersRes, custRes, cardsRes, settingsRes] = await Promise.all([
    supabase
      .from("orders")
      .select(
        "*, customer:customers(id, business_name, customer_name)"
      )
      .order("ordered_at", { ascending: false }),
    supabase
      .from("customers")
      .select("id, business_name, customer_name")
      .eq("status", "active")
      .order("business_name", { ascending: true }),
    supabase
      .from("cards")
      .select("id, card_code, card_type, status")
      .not("status", "in", "(sold,archived,deactivated)")
      .order("card_code", { ascending: true })
      .limit(200),
    supabase
      .from("platform_settings")
      .select("currency_symbol")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  return (
    <OrdersClient
      initialOrders={(ordersRes.data as Order[]) ?? []}
      customers={
        (custRes.data as Pick<
          Customer,
          "id" | "business_name" | "customer_name"
        >[]) ?? []
      }
      availableCards={
        (cardsRes.data as Pick<
          Card,
          "id" | "card_code" | "card_type" | "status"
        >[]) ?? []
      }
      currencySymbol={settingsRes.data?.currency_symbol || "₹"}
    />
  );
}
