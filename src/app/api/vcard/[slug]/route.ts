import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { LandingPageContent } from "@/types/database";

function escapeVCard(val: string | undefined | null): string {
  return (val || "").replace(/\r?\n/g, "\\n").replace(/;/g, "\\;");
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const admin = createAdminClient();

  const { data: page } = await admin
    .from("landing_pages")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (!page) {
    return new NextResponse("Not found", { status: 404 });
  }

  const content = (page.content_json || {}) as LandingPageContent;
  const bc = content.business_card || {};

  const fullName = bc.full_name || page.business_name;
  const org = bc.company || page.business_name;

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `FN:${escapeVCard(fullName)}`,
    `ORG:${escapeVCard(org)}`,
    bc.designation ? `TITLE:${escapeVCard(bc.designation)}` : null,
    bc.phone ? `TEL;TYPE=CELL:${escapeVCard(bc.phone)}` : null,
    bc.email ? `EMAIL;TYPE=INTERNET:${escapeVCard(bc.email)}` : null,
    bc.website ? `URL:${escapeVCard(bc.website)}` : null,
    page.business_description
      ? `NOTE:${escapeVCard(page.business_description)}`
      : null,
    "END:VCARD",
  ].filter(Boolean);

  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}.vcf"`,
    },
  });
}
