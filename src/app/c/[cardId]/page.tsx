import React from "react";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { ExternalLink, ShieldCheck, ArrowRight } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  buildVisitorHash,
  parseUserAgent,
  resolveTrafficSource,
} from "@/lib/analytics";
import { isSafeHttpUrl } from "@/lib/validators";
import { NfcLogo } from "@/components/brand/nfc-logo";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DynamicCardRouterPage({
  params,
  searchParams,
}: {
  params: Promise<{ cardId: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  const { cardId } = await params;
  const { src } = await searchParams;
  const normalizedCode = decodeURIComponent(cardId).trim().toUpperCase();

  const reqHeaders = await headers();
  const forwardedFor = reqHeaders.get("x-forwarded-for") || "unknown";
  const ip = forwardedFor.split(",")[0]?.trim() || "unknown";
  const userAgent = reqHeaders.get("user-agent") || "";
  const referrer = reqHeaders.get("referer") || null;

  const rate = checkRateLimit(`scan:${ip}`, 120, 60_000);
  if (!rate.allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-base font-semibold text-slate-900">
            Too many requests
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Please wait a moment before scanning this card again.
          </p>
        </div>
      </div>
    );
  }

  const admin = createAdminClient();

  const [{ data: card }, { data: settings }] = await Promise.all([
    admin
      .from("cards")
      .select("id, card_code, status, card_type, customer_id")
      .ilike("card_code", normalizedCode)
      .maybeSingle(),
    admin
      .from("platform_settings")
      .select("track_analytics, anonymize_visitors, require_redirect_confirmation")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  if (!card) {
    notFound();
  }

  if (["deactivated", "suspended", "archived"].includes(card.status)) {
    redirect("/inactive");
  }

  const { data: dest } = await admin
    .from("card_destinations")
    .select(
      "id, destination_type, destination_url, landing_page_id, require_confirmation, landing_page:landing_pages(id, slug, is_published)"
    )
    .eq("card_id", card.id)
    .eq("is_active", true)
    .maybeSingle();

  const isActiveStatus = ["configured", "activated", "sold"].includes(card.status);
  if (!isActiveStatus || !dest) {
    redirect(`/setup/${encodeURIComponent(card.card_code)}`);
  }

  // Resolve safe destination URL
  let targetUrl: string | null = null;
  let landingPageId: string | null = null;

  if (dest.destination_type === "landing_page" && dest.landing_page) {
    const lp = Array.isArray(dest.landing_page)
      ? dest.landing_page[0]
      : dest.landing_page;
    if (lp && lp.is_published && lp.slug) {
      targetUrl = `/p/${lp.slug}`;
      landingPageId = lp.id;
    }
  } else if (dest.destination_type === "external_url" && dest.destination_url) {
    if (isSafeHttpUrl(dest.destination_url)) {
      targetUrl = dest.destination_url;
    }
  }

  if (!targetUrl) {
    redirect(`/setup/${encodeURIComponent(card.card_code)}`);
  }

  // Record scan analytics if enabled
  if (settings?.track_analytics !== false) {
    const trafficSource = resolveTrafficSource(src);
    const { deviceType, browser, os } = parseUserAgent(userAgent);
    const visitorHash =
      settings?.anonymize_visitors === false
        ? null
        : buildVisitorHash(ip, userAgent);

    const eventType =
      trafficSource === "nfc"
        ? "nfc_tap"
        : trafficSource === "qr"
        ? "qr_scan"
        : "redirect";

    await admin.from("card_scan_events").insert({
      card_id: card.id,
      card_code: card.card_code,
      customer_id: card.customer_id,
      event_type: eventType,
      traffic_source: trafficSource,
      device_type: deviceType,
      browser,
      os,
      referrer: referrer ? referrer.slice(0, 500) : null,
      visitor_hash: visitorHash,
      landing_page_id: landingPageId,
    });
  }

  const needsConfirmation =
    dest.require_confirmation || settings?.require_redirect_confirmation;

  if (!needsConfirmation) {
    redirect(targetUrl);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <NfcLogo size="md" />
      <div className="mt-7 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <p className="mt-3 font-mono text-xs font-semibold text-indigo-600">
          {card.card_code}
        </p>
        <h1 className="mt-1 text-lg font-semibold text-slate-950">
          Continue to Destination
        </h1>
        <p className="mt-2 break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-600">
          {targetUrl}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild size="lg">
            <Link href={targetUrl}>
              Open Destination
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <p className="mt-2 inline-flex items-center justify-center gap-1 text-[11px] text-slate-400">
            <ExternalLink className="h-3 w-3" />
            Verified safe link via NFC Code
          </p>
        </div>
      </div>
    </div>
  );
}
