import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { verifyAdminApi } from "@/lib/auth";
import { cardTypeSchema, optionalSafeHttpUrlSchema } from "@/lib/validators";

const settingsSchema = z.object({
  platform_name: z.string().trim().min(2).max(100),
  logo_url: optionalSafeHttpUrlSchema.nullable(),
  primary_domain: z.string().trim().min(4).max(200),
  qr_foreground_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  qr_background_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  qr_include_logo: z.boolean(),
  default_landing_theme: z.enum([
    "minimal_light",
    "slate_dark",
    "warm_cafe",
    "indigo_glass",
    "emerald_fresh",
  ]),
  card_id_prefix: z
    .string()
    .trim()
    .min(1)
    .max(12)
    .regex(/^[A-Za-z0-9]+$/),
  default_card_type: cardTypeSchema,
  require_redirect_confirmation: z.boolean(),
  track_analytics: z.boolean(),
  anonymize_visitors: z.boolean(),
  currency_code: z.string().trim().min(3).max(6),
  currency_symbol: z.string().trim().min(1).max(4),
  business_address: z.string().trim().max(300).optional().nullable(),
  business_email: z.string().trim().email().optional().or(z.literal("")),
  business_phone: z.string().trim().max(40).optional().nullable(),
  profile_full_name: z.string().trim().min(2).max(100),
  profile_phone: z.string().trim().max(40).optional().nullable(),
  profile_organization: z.string().trim().max(120).optional().nullable(),
});

export async function PATCH(request: Request) {
  const admin = await verifyAdminApi();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const supabase = await createClient();

    const { error: setErr } = await supabase
      .from("platform_settings")
      .update({
        platform_name: v.platform_name,
        logo_url: v.logo_url || null,
        primary_domain: v.primary_domain.replace(/\/+$/, ""),
        qr_foreground_color: v.qr_foreground_color,
        qr_background_color: v.qr_background_color,
        qr_include_logo: v.qr_include_logo,
        default_landing_theme: v.default_landing_theme,
        card_id_prefix: v.card_id_prefix.toUpperCase(),
        default_card_type: v.default_card_type,
        require_redirect_confirmation: v.require_redirect_confirmation,
        track_analytics: v.track_analytics,
        anonymize_visitors: v.anonymize_visitors,
        currency_code: v.currency_code.toUpperCase(),
        currency_symbol: v.currency_symbol,
        business_address: v.business_address || null,
        business_email: v.business_email || null,
        business_phone: v.business_phone || null,
      })
      .eq("id", 1);

    if (setErr) {
      return NextResponse.json({ error: setErr.message }, { status: 500 });
    }

    const { error: profErr } = await supabase
      .from("profiles")
      .update({
        full_name: v.profile_full_name,
        phone: v.profile_phone || null,
        organization_name: v.profile_organization || null,
      })
      .eq("id", admin.userId);

    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}
