import React from "react";
import { createClient } from "@/lib/supabase/server";
import { QrGeneratorClient } from "@/components/cards/qr-generator-client";
import { getAppUrl } from "@/lib/utils";
import type { CardType } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function GenerateCardsPage() {
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("platform_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  const appDomain =
    settings?.primary_domain && settings.primary_domain !== "http://localhost:3000"
      ? settings.primary_domain
      : getAppUrl();

  return (
    <QrGeneratorClient
      defaultPrefix={settings?.card_id_prefix || "NFC"}
      defaultCardType={(settings?.default_card_type as CardType) || "website_redirect"}
      defaultFgColor={settings?.qr_foreground_color || "#0F172A"}
      defaultBgColor={settings?.qr_background_color || "#FFFFFF"}
      defaultIncludeLogo={settings?.qr_include_logo ?? false}
      appDomain={appDomain}
    />
  );
}
