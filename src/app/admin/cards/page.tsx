import React from "react";
import { createClient } from "@/lib/supabase/server";
import { CardsInventoryClient } from "@/components/cards/cards-inventory-client";
import type { Card, CardBatch, Customer } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CardsPage() {
  const supabase = await createClient();

  const [cardsRes, batchesRes, customersRes] = await Promise.all([
    supabase
      .from("cards")
      .select(
        "*, batch:card_batches(id, batch_code, name), customer:customers(id, customer_name, business_name, business_type)"
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("card_batches")
      .select("id, batch_code, name")
      .order("created_at", { ascending: false }),
    supabase
      .from("customers")
      .select("id, business_name, customer_name")
      .eq("status", "active")
      .order("business_name", { ascending: true }),
  ]);

  return (
    <CardsInventoryClient
      initialCards={(cardsRes.data as Card[]) ?? []}
      batches={(batchesRes.data as Pick<CardBatch, "id" | "batch_code" | "name">[]) ?? []}
      customers={
        (customersRes.data as Pick<
          Customer,
          "id" | "business_name" | "customer_name"
        >[]) ?? []
      }
    />
  );
}
