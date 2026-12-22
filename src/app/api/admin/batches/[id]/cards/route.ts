import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createClient();
  const { data: cards, error } = await supabase
    .from("cards")
    .select("*, customer:customers(id, customer_name, business_name, business_type)")
    .eq("batch_id", id)
    .order("card_code", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ cards: cards ?? [] });
}
