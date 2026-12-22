import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";

const paymentSchema = z.object({
  amount: z.coerce.number().positive(),
  payment_method: z.enum(["cash", "upi", "bank_transfer", "card", "other"]),
  reference_number: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(300).optional().nullable(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orderId } = await context.params;
  try {
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment" },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: order } = await supabase
      .from("orders")
      .select("id, customer_id, total")
      .eq("id", orderId)
      .single();

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    await supabase.from("payments").insert({
      order_id: orderId,
      customer_id: order.customer_id,
      amount: parsed.data.amount,
      payment_method: parsed.data.payment_method,
      status: "paid",
      reference_number: parsed.data.reference_number || null,
      notes: parsed.data.notes || null,
      recorded_by: admin.userId,
    });

    const { data: allPayments } = await supabase
      .from("payments")
      .select("amount")
      .eq("order_id", orderId);

    const totalPaid = (allPayments ?? []).reduce(
      (sum, p) => sum + Number(p.amount),
      0
    );

    const nextPaymentStatus =
      totalPaid >= Number(order.total) ? "paid" : "partially_paid";

    await supabase
      .from("orders")
      .update({ payment_status: nextPaymentStatus })
      .eq("id", orderId);

    await supabase
      .from("invoices")
      .update({
        amount_paid: totalPaid,
        status: nextPaymentStatus,
      })
      .eq("order_id", orderId);

    return NextResponse.json({ ok: true, totalPaid, payment_status: nextPaymentStatus });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
