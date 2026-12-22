import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";

const orderItemInputSchema = z.object({
  card_id: z.string().uuid().optional().nullable(),
  card_type: z.string().min(1),
  description: z.string().trim().min(1).max(200),
  quantity: z.coerce.number().int().min(1).max(10000),
  unit_price: z.coerce.number().min(0),
  discount: z.coerce.number().min(0).default(0),
});

const createOrderSchema = z.object({
  customer_id: z.string().uuid("Select a customer"),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  payment_status: z
    .enum(["pending", "paid", "partially_paid", "refunded"])
    .default("pending"),
  payment_method: z
    .enum(["cash", "upi", "bank_transfer", "card", "other"])
    .default("upi"),
  amount_paid: z.coerce.number().min(0).default(0),
  delivery_status: z
    .enum(["processing", "ready", "shipped", "delivered"])
    .default("processing"),
  notes: z.string().max(1000).optional().nullable(),
  items: z.array(orderItemInputSchema).min(1, "Add at least one item"),
});

export async function POST(request: Request) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order data" },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const supabase = await createClient();

    const subtotal = v.items.reduce(
      (sum, item) =>
        sum + Math.max(0, item.quantity * item.unit_price - item.discount),
      0
    );
    const total = Math.max(0, subtotal - v.discount + v.tax);
    const paidAmount =
      v.payment_status === "paid"
        ? total
        : v.payment_status === "partially_paid"
        ? Math.min(total, v.amount_paid)
        : 0;

    const [{ data: orderNum }, { data: invoiceNum }] = await Promise.all([
      supabase.rpc("generate_order_number"),
      supabase.rpc("generate_invoice_number"),
    ]);

    const orderNumber = String(orderNum || `ORD-${Date.now()}`);
    const invoiceNumber = String(invoiceNum || `INV-${Date.now()}`);

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_id: v.customer_id,
        status: "confirmed",
        payment_status: v.payment_status,
        delivery_status: v.delivery_status,
        subtotal,
        discount: v.discount,
        tax: v.tax,
        total,
        notes: v.notes || null,
        created_by: admin.userId,
      })
      .select("*")
      .single();

    if (orderErr || !order) {
      return NextResponse.json(
        { error: orderErr?.message || "Failed to create order" },
        { status: 500 }
      );
    }

    const itemRows = v.items.map((item) => ({
      order_id: order.id,
      card_id: item.card_id || null,
      card_type: item.card_type,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      discount: item.discount,
      line_total: Math.max(0, item.quantity * item.unit_price - item.discount),
    }));

    await supabase.from("order_items").insert(itemRows);

    // Mark specific linked cards as Sold and assign to Customer
    const linkedCardIds = v.items
      .map((i) => i.card_id)
      .filter((cid): cid is string => Boolean(cid));

    if (linkedCardIds.length > 0) {
      const nowIso = new Date().toISOString();
      await supabase
        .from("card_assignments")
        .update({ is_current: false, unassigned_at: nowIso })
        .in("card_id", linkedCardIds)
        .eq("is_current", true);

      const { data: soldCards } = await supabase
        .from("cards")
        .update({
          customer_id: v.customer_id,
          status: "sold",
          sold_at: nowIso,
        })
        .in("id", linkedCardIds)
        .select("id, card_code");

      if (soldCards && soldCards.length > 0) {
        await supabase.from("card_assignments").insert(
          soldCards.map((c) => ({
            card_id: c.id,
            customer_id: v.customer_id,
            assigned_by: admin.userId,
            is_current: true,
          }))
        );
        await supabase.from("card_activity_logs").insert(
          soldCards.map((c) => ({
            card_id: c.id,
            card_code: c.card_code,
            customer_id: v.customer_id,
            actor_id: admin.userId,
            action: "card_sold",
            summary: `Sold ${c.card_code} on order ${orderNumber}`,
            metadata: { order_id: order.id, order_number: orderNumber },
          }))
        );
      }
    }

    if (paidAmount > 0) {
      await supabase.from("payments").insert({
        order_id: order.id,
        customer_id: v.customer_id,
        amount: paidAmount,
        payment_method: v.payment_method,
        status: v.payment_status,
        recorded_by: admin.userId,
      });
    }

    const invoiceStatus =
      v.payment_status === "paid"
        ? "paid"
        : v.payment_status === "partially_paid"
        ? "partially_paid"
        : v.payment_status === "refunded"
        ? "refunded"
        : "unpaid";

    await supabase.from("invoices").insert({
      invoice_number: invoiceNumber,
      order_id: order.id,
      customer_id: v.customer_id,
      subtotal,
      discount: v.discount,
      tax: v.tax,
      total,
      amount_paid: paidAmount,
      status: invoiceStatus,
      created_by: admin.userId,
    });

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
