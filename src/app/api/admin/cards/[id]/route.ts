import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { cardStatusSchema, cardTypeSchema, isSafeHttpUrl } from "@/lib/validators";

const updateCardSchema = z.object({
  card_type: cardTypeSchema.optional(),
  status: cardStatusSchema.optional(),
  nfc_status: z.enum(["not_written", "written", "tested", "ready"]).optional(),
  customer_id: z.string().uuid().nullable().optional(),
  is_printed: z.boolean().optional(),
  notes: z.string().max(1000).nullable().optional(),
  destination_type: z.enum(["external_url", "landing_page"]).optional(),
  destination_url: z.string().trim().nullable().optional(),
  landing_page_id: z.string().uuid().nullable().optional(),
  require_confirmation: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createClient();

  try {
    const body = await request.json();
    const parsed = updateCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    const { data: existingCard, error: fetchErr } = await supabase
      .from("cards")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchErr || !existingCard) {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }

    const cardUpdate: Record<string, unknown> = {};
    if (data.card_type !== undefined) cardUpdate.card_type = data.card_type;
    if (data.notes !== undefined) cardUpdate.notes = data.notes;
    if (data.customer_id !== undefined) cardUpdate.customer_id = data.customer_id;

    if (data.is_printed !== undefined) {
      cardUpdate.is_printed = data.is_printed;
      if (data.is_printed && !existingCard.printed_at) {
        cardUpdate.printed_at = new Date().toISOString();
      }
    }

    if (data.nfc_status !== undefined) {
      cardUpdate.nfc_status = data.nfc_status;
      if (data.nfc_status === "written" && !data.status) {
        if (["generated", "printed", "blank"].includes(existingCard.status)) {
          cardUpdate.status = "nfc_written";
        }
      } else if (data.nfc_status === "tested" && !data.status) {
        if (["generated", "printed", "blank", "nfc_written"].includes(existingCard.status)) {
          cardUpdate.status = "tested";
        }
      } else if (data.nfc_status === "ready" && !data.status) {
        if (["generated", "printed", "blank", "nfc_written", "tested"].includes(existingCard.status)) {
          cardUpdate.status = "ready_for_sale";
        }
      }
    }

    if (data.status !== undefined) {
      cardUpdate.status = data.status;
      if (data.status === "printed") {
        cardUpdate.is_printed = true;
        cardUpdate.printed_at = existingCard.printed_at || new Date().toISOString();
      }
      if (data.status === "activated" && !existingCard.activated_at) {
        cardUpdate.activated_at = new Date().toISOString();
      }
      if (data.status === "sold" && !existingCard.sold_at) {
        cardUpdate.sold_at = new Date().toISOString();
      }
    }

    if (Object.keys(cardUpdate).length > 0) {
      const { error: updErr } = await supabase
        .from("cards")
        .update(cardUpdate)
        .eq("id", id);
      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 500 });
      }
    }

    // Customer assignment history update
    if (
      data.customer_id !== undefined &&
      data.customer_id !== existingCard.customer_id
    ) {
      await supabase
        .from("card_assignments")
        .update({ is_current: false, unassigned_at: new Date().toISOString() })
        .eq("card_id", id)
        .eq("is_current", true);

      if (data.customer_id) {
        await supabase.from("card_assignments").insert({
          card_id: id,
          customer_id: data.customer_id,
          assigned_by: admin.userId,
          is_current: true,
        });
        await supabase.from("card_activity_logs").insert({
          card_id: id,
          card_code: existingCard.card_code,
          customer_id: data.customer_id,
          actor_id: admin.userId,
          action: "card_assigned",
          summary: `Assigned ${existingCard.card_code} to customer`,
        });
      }
    }

    // Destination update
    if (data.destination_type !== undefined) {
      if (data.destination_type === "external_url") {
        if (!data.destination_url || !isSafeHttpUrl(data.destination_url)) {
          return NextResponse.json(
            { error: "Provide a valid http:// or https:// destination URL" },
            { status: 400 }
          );
        }
      } else if (!data.landing_page_id) {
        return NextResponse.json(
          { error: "Select a landing page" },
          { status: 400 }
        );
      }

      await supabase
        .from("card_destinations")
        .update({ is_active: false })
        .eq("card_id", id)
        .eq("is_active", true);

      const { error: destErr } = await supabase.from("card_destinations").insert({
        card_id: id,
        destination_type: data.destination_type,
        destination_url:
          data.destination_type === "external_url" ? data.destination_url : null,
        landing_page_id:
          data.destination_type === "landing_page" ? data.landing_page_id : null,
        is_active: true,
        require_confirmation: data.require_confirmation ?? false,
        updated_by: admin.userId,
      });

      if (destErr) {
        return NextResponse.json({ error: destErr.message }, { status: 500 });
      }

      await supabase.from("card_activity_logs").insert({
        card_id: id,
        card_code: existingCard.card_code,
        customer_id: data.customer_id ?? existingCard.customer_id,
        actor_id: admin.userId,
        action: "url_updated",
        summary: `Updated destination for ${existingCard.card_code}`,
        metadata: {
          destination_type: data.destination_type,
          destination_url: data.destination_url,
          landing_page_id: data.landing_page_id,
        },
      });
    }

    // Activity logs for status / NFC transitions
    if (data.nfc_status !== undefined && data.nfc_status !== existingCard.nfc_status) {
      const nfcActionMap: Record<string, string> = {
        written: "nfc_written",
        tested: "nfc_tested",
        ready: "nfc_ready",
      };
      if (nfcActionMap[data.nfc_status]) {
        await supabase.from("card_activity_logs").insert({
          card_id: id,
          card_code: existingCard.card_code,
          actor_id: admin.userId,
          action: nfcActionMap[data.nfc_status],
          summary: `Marked ${existingCard.card_code} NFC status as ${data.nfc_status}`,
        });
      }
    }

    if (data.status !== undefined && data.status !== existingCard.status) {
      const action =
        data.status === "activated"
          ? "card_activated"
          : data.status === "deactivated"
          ? "card_deactivated"
          : data.status === "archived"
          ? "card_archived"
          : data.status === "sold"
          ? "card_sold"
          : "status_changed";

      await supabase.from("card_activity_logs").insert({
        card_id: id,
        card_code: existingCard.card_code,
        actor_id: admin.userId,
        action,
        summary: `Changed ${existingCard.card_code} status from ${existingCard.status} to ${data.status}`,
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createClient();

  const { data: card } = await supabase
    .from("cards")
    .select("id, card_code, status")
    .eq("id", id)
    .single();

  if (!card) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  // Prevent accidental deletion of activated or sold cards
  if (["activated", "sold"].includes(card.status)) {
    return NextResponse.json(
      {
        error:
          "Activated or sold cards cannot be deleted. Deactivate or archive the card instead.",
      },
      { status: 409 }
    );
  }

  const { error } = await supabase.from("cards").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
