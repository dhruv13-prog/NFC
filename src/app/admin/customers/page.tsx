import React from "react";
import { createClient } from "@/lib/supabase/server";
import { CustomersClient } from "@/components/customers/customers-client";
import type { Customer } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const supabase = await createClient();

  const [customersRes, cardsRes] = await Promise.all([
    supabase
      .from("customers")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("cards").select("id, customer_id"),
  ]);

  const countMap = new Map<string, number>();
  for (const c of cardsRes.data ?? []) {
    if (c.customer_id) {
      countMap.set(c.customer_id, (countMap.get(c.customer_id) || 0) + 1);
    }
  }

  const enriched = ((customersRes.data as Customer[]) ?? []).map((cust) => ({
    ...cust,
    card_count: countMap.get(cust.id) || 0,
  }));

  return <CustomersClient initialCustomers={enriched} />;
}
