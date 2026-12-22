import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";

const patchOrderSchema = z.object({
  payment_status: z
    .enum(["pending", "paid", "partially_paid", "refunded"])
    .optional(),
  delivery_status: z
    .enum(["processing", "ready", "shipped", "delivered"])
    .optional(),
  status: z.enum(["draft", "confirmed", "completed", "cancelled"]).optional(),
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
  try {
    const body = await request.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid update" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: updated, error } = await supabase
      .from("orders")
      .update(parsed.data)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (parsed.data.payment_status) {
      const invStatus =
        parsed.data.payment_status === "pending"
          ? "unpaid"
          : parsed.data.payment_status;
      await supabase
        .from("invoices")
        .update({
          status: invStatus,
          ...(parsed.data.payment_status === "paid"
            ? { amount_paid: updated.total }
            : {}),
        })
        .eq("order_id", id);
    }

    return NextResponse.json({ order: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
