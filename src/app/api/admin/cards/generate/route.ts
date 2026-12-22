import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { generateBatchSchema } from "@/lib/validators";
import { getAppUrl } from "@/lib/utils";

export async function POST(request: Request) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = generateBatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: settings } = await supabase
      .from("platform_settings")
      .select("primary_domain")
      .eq("id", 1)
      .maybeSingle();

    const baseUrl =
      settings?.primary_domain?.trim() &&
      settings.primary_domain !== "http://localhost:3000"
        ? settings.primary_domain.trim()
        : getAppUrl();

    const {
      batch_name,
      quantity,
      card_type,
      prefix,
      notes,
      fg_color,
      bg_color,
      include_label,
      include_logo,
    } = parsed.data;

    const qrOptions = {
      fg_color,
      bg_color,
      include_label,
      include_logo,
    };

    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "generate_card_batch",
      {
        p_batch_name: batch_name,
        p_quantity: quantity,
        p_card_type: card_type,
        p_prefix: prefix,
        p_base_url: baseUrl,
        p_notes: notes || null,
        p_qr_options: qrOptions,
      }
    );

    if (rpcError || !rpcRows || rpcRows.length === 0) {
      return NextResponse.json(
        { error: rpcError?.message || "Failed to generate batch" },
        { status: 500 }
      );
    }

    const batchSummary = rpcRows[0];

    await supabase.from("card_activity_logs").insert({
      actor_id: admin.userId,
      action: "batch_generated",
      summary: `Generated batch ${batchSummary.batch_code} (${batchSummary.generated_count} cards: ${batchSummary.first_card_code} to ${batchSummary.last_card_code})`,
      metadata: batchSummary,
    });

    const { data: cards } = await supabase
      .from("cards")
      .select("*")
      .eq("batch_id", batchSummary.batch_id)
      .order("card_code", { ascending: true });

    return NextResponse.json({
      batch: batchSummary,
      cards: cards ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
