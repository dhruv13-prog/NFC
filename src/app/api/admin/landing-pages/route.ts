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

const landingPagePayloadSchema = z.object({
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

export async function POST(request: Request) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = landingPagePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid landing page data" },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const cleanSlug = slugify(v.slug) || `page-${Date.now()}`;
    const supabase = await createClient();

    const { data: page, error } = await supabase
      .from("landing_pages")
      .insert({
        slug: cleanSlug,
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
        created_by: admin.userId,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (v.buttons.length > 0) {
      const { error: btnErr } = await supabase
        .from("landing_page_buttons")
        .insert(
          v.buttons.map((b, idx) => ({
            landing_page_id: page.id,
            button_type: b.button_type,
            label: b.label,
            url: b.url,
            sort_order: idx,
            is_visible: b.is_visible,
          }))
        );
      if (btnErr) {
        return NextResponse.json({ error: btnErr.message }, { status: 500 });
      }
    }

    const { data: fullPage } = await supabase
      .from("landing_pages")
      .select(
        "*, buttons:landing_page_buttons(*), customer:customers(id, business_name, customer_name)"
      )
      .eq("id", page.id)
      .single();

    return NextResponse.json({ landingPage: fullPage });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
