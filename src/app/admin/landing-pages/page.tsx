import React from "react";
import { createClient } from "@/lib/supabase/server";
import { LandingBuilderClient } from "@/components/landing/landing-builder-client";
import type { Customer, LandingPage, LandingTheme } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LandingPagesPage() {
  const supabase = await createClient();

  const [pagesRes, custRes, settingsRes] = await Promise.all([
    supabase
      .from("landing_pages")
      .select(
        "*, buttons:landing_page_buttons(*), customer:customers(id, business_name, customer_name)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("customers")
      .select("id, business_name, customer_name")
      .eq("status", "active")
      .order("business_name", { ascending: true }),
    supabase
      .from("platform_settings")
      .select("default_landing_theme")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  return (
    <LandingBuilderClient
      initialPages={(pagesRes.data as LandingPage[]) ?? []}
      customers={
        (custRes.data as Pick<
          Customer,
          "id" | "business_name" | "customer_name"
        >[]) ?? []
      }
      defaultTheme={
        (settingsRes.data?.default_landing_theme as LandingTheme) ||
        "minimal_light"
      }
    />
  );
}
