import React from "react";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { SettingsClient } from "@/components/settings/settings-client";
import type { PlatformSettings } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await requireAdmin();
  const supabase = await createClient();

  const { data: settings } = await supabase
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .single();

  const fallbackSettings: PlatformSettings = {
    id: 1,
    platform_name: "NFC Code",
    logo_url: null,
    primary_domain: "http://localhost:3000",
    qr_foreground_color: "#0F172A",
    qr_background_color: "#FFFFFF",
    qr_include_logo: false,
    default_landing_theme: "minimal_light",
    card_id_prefix: "NFC",
    default_card_type: "website_redirect",
    require_redirect_confirmation: false,
    track_analytics: true,
    anonymize_visitors: true,
    currency_code: "INR",
    currency_symbol: "₹",
    business_address: null,
    business_email: null,
    business_phone: null,
  };

  return (
    <SettingsClient
      settings={(settings as PlatformSettings) || fallbackSettings}
      profile={session.profile}
    />
  );
}
