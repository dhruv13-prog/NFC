import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { customerSchema } from "@/lib/validators";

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

    // Quick archive/restore support
    if (body.status && Object.keys(body).length === 1) {
      if (!["active", "archived"].includes(body.status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      const supabase = await createClient();
      const { data, error } = await supabase
        .from("customers")
        .update({ status: body.status })
        .eq("id", id)
        .select("*")
        .single();
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ customer: data });
    }

    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid customer fields" },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("customers")
      .update({
        customer_name: v.customer_name,
        business_name: v.business_name,
        business_type: v.business_type,
        phone: v.phone || null,
        email: v.email || null,
        address: v.address || null,
        city: v.city || null,
        state: v.state || null,
        website: v.website || null,
        google_business_url: v.google_business_url || null,
        notes: v.notes || null,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ customer: data });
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

  const { count: orderCount } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", id);

  if ((orderCount ?? 0) > 0) {
    return NextResponse.json(
      {
        error:
          "Customers with existing sales orders cannot be permanently deleted. Archive the customer instead.",
      },
      { status: 409 }
    );
  }

  const { error } = await supabase.from("customers").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
