import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { cardTypeSchema, isSafeActionUrl, optionalSafeHttpUrlSchema } from "@/lib/validators";
import { slugify } from "@/lib/utils";

const buttonSchema = z.object({
  button_type: z.enum([
    "website",
    "whatsapp",
    "phone",
    "instagram",
    "google_review",
    "google_maps",
    "digital_menu",
    "booking",
    "linkedin",
    "email",
    "custom",
  ]),
  label: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).refine(isSafeActionUrl, {
    message: "Button URL must use http://, https://, tel:, or mailto:",
  }),
  sort_order: z.number().int().min(0),
  is_visible: z.boolean().default(true),
});

const updateSchema = z.object({
  slug: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(120),
  business_name: z.string().trim().min(2).max(140),
  business_description: z.string().trim().max(600).optional().nullable(),
  logo_url: optionalSafeHttpUrlSchema.nullable(),
  cover_image_url: optionalSafeHttpUrlSchema.nullable(),
  brand_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#4F46E5"),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#0F172A"),
  background_theme: z
    .enum([
      "minimal_light",
      "slate_dark",
      "warm_cafe",
      "indigo_glass",
      "emerald_fresh",
    ])
    .default("minimal_light"),
  card_type: cardTypeSchema.default("landing_page"),
  content_json: z.record(z.unknown()).default({}),
  is_published: z.boolean().default(true),
  customer_id: z.string().uuid().optional().nullable(),
  buttons: z.array(buttonSchema).default([]),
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
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payload" },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const supabase = await createClient();

    const { error: updErr } = await supabase
      .from("landing_pages")
      .update({
        slug: slugify(v.slug) || `page-${Date.now()}`,
        title: v.title,
        business_name: v.business_name,
        business_description: v.business_description || null,
        logo_url: v.logo_url || null,
        cover_image_url: v.cover_image_url || null,
        brand_color: v.brand_color,
        accent_color: v.accent_color,
        background_theme: v.background_theme,
        card_type: v.card_type,
        content_json: v.content_json,
        is_published: v.is_published,
        customer_id: v.customer_id || null,
      })
      .eq("id", id);

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    await supabase
      .from("landing_page_buttons")
      .delete()
      .eq("landing_page_id", id);

    if (v.buttons.length > 0) {
      await supabase.from("landing_page_buttons").insert(
        v.buttons.map((b, idx) => ({
          landing_page_id: id,
          button_type: b.button_type,
          label: b.label,
          url: b.url,
          sort_order: idx,
          is_visible: b.is_visible,
        }))
      );
    }

    const { data: fullPage } = await supabase
      .from("landing_pages")
      .select(
        "*, buttons:landing_page_buttons(*), customer:customers(id, business_name, customer_name)"
      )
      .eq("id", id)
      .single();

    return NextResponse.json({ landingPage: fullPage });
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
  const { error } = await supabase.from("landing_pages").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
