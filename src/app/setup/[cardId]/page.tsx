import React from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionProfile } from "@/lib/auth";
import { hashActivationToken } from "@/lib/analytics";
import { CardSetupClient } from "@/components/setup/card-setup-client";
import type { CardStatus, CardType, Customer, LandingPage } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function SetupCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ cardId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { cardId } = await params;
  const { token } = await searchParams;
  const normalizedCode = decodeURIComponent(cardId).trim().toUpperCase();

  const admin = createAdminClient();
  const { data: card } = await admin
    .from("cards")
    .select(
      "id, card_code, status, card_type, permanent_url, activation_token_hash, activation_token_expires_at"
    )
    .ilike("card_code", normalizedCode)
    .maybeSingle();

  if (!card) {
    notFound();
  }

  const session = await getSessionProfile();
  const isAdminAuthorized =
    !!session && session.profile.role === "admin" && session.profile.is_active;

  let hasValidTokenFromQuery = false;
  if (
    token &&
    card.activation_token_hash &&
    card.activation_token_expires_at &&
    new Date(card.activation_token_expires_at).getTime() > Date.now()
  ) {
    if (hashActivationToken(token) === card.activation_token_hash) {
      hasValidTokenFromQuery = true;
    }
  }

  let customers: Pick<Customer, "id" | "business_name" | "customer_name">[] = [];
  let landingPages: Pick<LandingPage, "id" | "slug" | "title" | "business_name">[] = [];

  if (isAdminAuthorized) {
    const [custRes, lpRes] = await Promise.all([
      admin
        .from("customers")
        .select("id, business_name, customer_name")
        .eq("status", "active")
        .order("business_name", { ascending: true }),
      admin
        .from("landing_pages")
        .select("id, slug, title, business_name")
        .order("created_at", { ascending: false }),
    ]);
    customers = (custRes.data as typeof customers) ?? [];
    landingPages = (lpRes.data as typeof landingPages) ?? [];
  }

  return (
    <CardSetupClient
      card={{
        id: card.id,
        card_code: card.card_code,
        status: card.status as CardStatus,
        card_type: card.card_type as CardType,
        permanent_url: card.permanent_url,
      }}
      isAdminAuthorized={isAdminAuthorized}
      hasValidTokenFromQuery={hasValidTokenFromQuery}
      initialToken={token || ""}
      customers={customers}
      landingPages={landingPages}
    />
  );
}
