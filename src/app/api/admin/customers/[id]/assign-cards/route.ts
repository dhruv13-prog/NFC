import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";

const assignSchema = z.object({
  cardIds: z.array(z.string().uuid()).min(1).max(200),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: customerId } = await context.params;
  try {
    const body = await request.json();
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Select at least one card" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: customer } = await supabase
      .from("customers")
      .select("id, business_name")
      .eq("id", customerId)
      .single();

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const { cardIds } = parsed.data;

    await supabase
      .from("card_assignments")
      .update({ is_current: false, unassigned_at: nowIso })
      .in("card_id", cardIds)
      .eq("is_current", true);

    const { data: updatedCards, error } = await supabase
      .from("cards")
      .update({ customer_id: customerId })
      .in("id", cardIds)
      .select("id, card_code");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const assignments = (updatedCards ?? []).map((c) => ({
      card_id: c.id,
      customer_id: customerId,
      assigned_by: admin.userId,
      is_current: true,
    }));

    if (assignments.length > 0) {
      await supabase.from("card_assignments").insert(assignments);
      await supabase.from("card_activity_logs").insert(
        (updatedCards ?? []).map((c) => ({
          card_id: c.id,
          card_code: c.card_code,
          customer_id: customerId,
          actor_id: admin.userId,
          action: "card_assigned",
          summary: `Assigned ${c.card_code} to ${customer.business_name}`,
        }))
      );
    }

    return NextResponse.json({ assignedCount: updatedCards?.length ?? 0 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
