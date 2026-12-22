import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { generateRawActivationToken, hashActivationToken } from "@/lib/analytics";

export async function POST(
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
    .select("id, card_code")
    .eq("id", id)
    .single();

  if (!card) {
    return NextResponse.json({ error: "Card not found" }, { status: 404 });
  }

  const rawToken = generateRawActivationToken();
  const tokenHash = hashActivationToken(rawToken);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase
    .from("cards")
    .update({
      activation_token_hash: tokenHash,
      activation_token_expires_at: expiresAt,
    })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await supabase.from("card_activity_logs").insert({
    card_id: id,
    card_code: card.card_code,
    actor_id: admin.userId,
    action: "activation_token_issued",
    summary: `Issued one-time setup token for ${card.card_code} (expires in 24h)`,
  });

  return NextResponse.json({
    token: rawToken,
    expiresAt,
  });
}
