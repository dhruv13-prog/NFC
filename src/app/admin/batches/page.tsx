import React from "react";
import { createClient } from "@/lib/supabase/server";
import { BatchesClient } from "@/components/cards/batches-client";
import type { CardBatch } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function BatchesPage() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("card_batches")
    .select("*")
    .order("created_at", { ascending: false });

  return <BatchesClient initialBatches={(data as CardBatch[]) ?? []} />;
}
