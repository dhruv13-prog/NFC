import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionProfile } from "@/lib/auth";
import { activateCardSchema } from "@/lib/validators";
import { hashActivationToken } from "@/lib/analytics";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ cardId: string }> }
) {
  const { cardId } = await context.params;
  const normalizedCode = decodeURIComponent(cardId).trim().toUpperCase();

  const reqHeaders = await headers();
  const ip = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rate = checkRateLimit(`setup:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many setup attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = activateCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid configuration" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const adminClient = createAdminClient();

    const { data: card } = await adminClient
      .from("cards")
      .select(
        "id, card_code, status, customer_id, activation_token_hash, activation_token_expires_at"
      )
      .ilike("card_code", normalizedCode)
      .maybeSingle();

    if (!card) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    // Authorization Check: Either authenticated admin session OR valid non-expired one-time token
    const session = await getSessionProfile();
    const isAdminSession =
      !!session &&
      session.profile.role === "admin" &&
      session.profile.is_active;

    let authorizedByToken = false;
    if (!isAdminSession) {
      const rawToken = input.activation_token?.trim();
      if (
        rawToken &&
        card.activation_token_hash &&
        card.activation_token_expires_at &&
        new Date(card.activation_token_expires_at).getTime() > Date.now()
      ) {
        const providedHash = hashActivationToken(rawToken);
        if (providedHash === card.activation_token_hash) {
          authorizedByToken = true;
        }
      }
    }

    if (!isAdminSession && !authorizedByToken) {
      return NextResponse.json(
        {
          error:
            "Unauthorized. Sign in as an administrator or provide a valid one-time activation token.",
        },
        { status: 401 }
      );
    }

    const nextStatus = input.activate_now ? "activated" : "configured";
    const nowIso = new Date().toISOString();

    const updateCardPayload: Record<string, unknown> = {
      card_type: input.card_type,
      status: nextStatus,
      notes: input.notes ?? null,
    };

    if (input.activate_now) {
      updateCardPayload.activated_at = nowIso;
    }

    // Consume one-time token once used
    if (authorizedByToken) {
      updateCardPayload.activation_token_hash = null;
      updateCardPayload.activation_token_expires_at = null;
    }

    if (input.customer_id) {
      updateCardPayload.customer_id = input.customer_id;
    }

    const { error: cardUpdErr } = await adminClient
      .from("cards")
      .update(updateCardPayload)
      .eq("id", card.id);

    if (cardUpdErr) {
      return NextResponse.json({ error: cardUpdErr.message }, { status: 500 });
    }

    // Customer assignment record
    if (input.customer_id && input.customer_id !== card.customer_id) {
      await adminClient
        .from("card_assignments")
        .update({ is_current: false, unassigned_at: nowIso })
        .eq("card_id", card.id)
        .eq("is_current", true);

      await adminClient.from("card_assignments").insert({
        card_id: card.id,
        customer_id: input.customer_id,
        assigned_by: session?.userId || null,
        is_current: true,
      });
    }

    // Deactivate previous active destinations & insert new active destination
    await adminClient
      .from("card_destinations")
      .update({ is_active: false })
      .eq("card_id", card.id)
      .eq("is_active", true);

    const { error: destErr } = await adminClient.from("card_destinations").insert({
      card_id: card.id,
      destination_type: input.destination_type,
      destination_url:
        input.destination_type === "external_url" ? input.destination_url : null,
      landing_page_id:
        input.destination_type === "landing_page" ? input.landing_page_id : null,
      is_active: true,
      require_confirmation: input.require_confirmation,
      updated_by: session?.userId || null,
    });

    if (destErr) {
      return NextResponse.json({ error: destErr.message }, { status: 500 });
    }

    await adminClient.from("card_activity_logs").insert({
      card_id: card.id,
      card_code: card.card_code,
      customer_id: input.customer_id || card.customer_id,
      actor_id: session?.userId || null,
      action: input.activate_now ? "card_activated" : "url_updated",
      summary: `${input.activate_now ? "Activated" : "Configured"} ${card.card_code} via setup workflow${authorizedByToken ? " (one-time token)" : ""}`,
      metadata: {
        card_type: input.card_type,
        destination_type: input.destination_type,
      },
    });

    return NextResponse.json({
      ok: true,
      card_code: card.card_code,
      status: nextStatus,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
