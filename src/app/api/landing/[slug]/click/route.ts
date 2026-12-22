import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const reqHeaders = await headers();
  const ip = reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  const rate = checkRateLimit(`btn-click:${ip}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  try {
    const { buttonId } = await request.json();
    if (!buttonId || typeof buttonId !== "string") {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: btn } = await admin
      .from("landing_page_buttons")
      .select("id, click_count, landing_page:landing_pages!inner(slug, is_published)")
      .eq("id", buttonId)
      .maybeSingle();

    if (!btn) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    const lp = Array.isArray(btn.landing_page)
      ? btn.landing_page[0]
      : btn.landing_page;
    if (!lp || lp.slug !== slug || !lp.is_published) {
      return NextResponse.json({ ok: false }, { status: 404 });
    }

    await admin
      .from("landing_page_buttons")
      .update({ click_count: (btn.click_count || 0) + 1 })
      .eq("id", btn.id);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
