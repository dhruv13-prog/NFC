import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { cardStatusSchema } from "@/lib/validators";

const bulkStatusSchema = z.object({
  cardIds: z.array(z.string().uuid()).min(1).max(1000),
  status: cardStatusSchema,
  markPrinted: z.boolean().optional(),
});

export async function POST(request: Request) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = bulkStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const { cardIds, status, markPrinted } = parsed.data;
    const supabase = await createClient();

    const updatePayload: Record<string, unknown> = { status };
    if (status === "printed" || markPrinted) {
      updatePayload.is_printed = true;
      updatePayload.printed_at = new Date().toISOString();
    }
    if (status === "activated") {
      updatePayload.activated_at = new Date().toISOString();
    }
    if (status === "sold") {
      updatePayload.sold_at = new Date().toISOString();
    }

    const { data: updatedCards, error } = await supabase
      .from("cards")
      .update(updatePayload)
      .in("id", cardIds)
      .select("id, card_code, batch_id");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Recalculate printed_count for affected batches if printed
    if (status === "printed" || markPrinted) {
      const batchIds = Array.from(
        new Set((updatedCards ?? []).map((c) => c.batch_id).filter(Boolean))
      ) as string[];
      for (const batchId of batchIds) {
        const { count } = await supabase
          .from("cards")
          .select("id", { count: "exact", head: true })
          .eq("batch_id", batchId)
          .eq("is_printed", true);
        await supabase
          .from("card_batches")
          .update({ printed_count: count ?? 0 })
          .eq("id", batchId);
      }
    }

    const logs = (updatedCards ?? []).map((c) => ({
      card_id: c.id,
      card_code: c.card_code,
      actor_id: admin.userId,
      action: status === "printed" ? "card_printed" : "status_changed",
      summary: `Bulk updated ${c.card_code} status to ${status}`,
      metadata: { status },
    }));

    if (logs.length > 0) {
      await supabase.from("card_activity_logs").insert(logs);
    }

    return NextResponse.json({
      updatedCount: updatedCards?.length ?? 0,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
