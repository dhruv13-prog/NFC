import React from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CardDetailClient } from "@/components/cards/card-detail-client";
import type {
  Card,
  CardActivityLog,
  CardDestination,
  Customer,
  LandingPage,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [cardRes, destRes, customersRes, landingRes, logsRes, scanCountRes] =
    await Promise.all([
      supabase
        .from("cards")
        .select(
          "*, batch:card_batches(id, batch_code, name), customer:customers(id, customer_name, business_name, business_type)"
        )
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("card_destinations")
        .select("*")
        .eq("card_id", id)
        .eq("is_active", true)
        .maybeSingle(),
      supabase
        .from("customers")
        .select("id, business_name, customer_name")
        .eq("status", "active")
        .order("business_name", { ascending: true }),
      supabase
        .from("landing_pages")
        .select("id, slug, title, business_name")
        .order("created_at", { ascending: false }),
      supabase
        .from("card_activity_logs")
        .select("*")
        .eq("card_id", id)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("card_scan_events")
        .select("id", { count: "exact", head: true })
        .eq("card_id", id),
    ]);

  if (!cardRes.data) {
    notFound();
  }

  return (
    <CardDetailClient
      card={cardRes.data as Card}
      activeDestination={(destRes.data as CardDestination) ?? null}
      customers={
        (customersRes.data as Pick<
          Customer,
          "id" | "business_name" | "customer_name"
        >[]) ?? []
      }
      landingPages={
        (landingRes.data as Pick<
          LandingPage,
          "id" | "slug" | "title" | "business_name"
        >[]) ?? []
      }
      logs={(logsRes.data as CardActivityLog[]) ?? []}
      scanCount={scanCountRes.count ?? 0}
    />
  );
}
