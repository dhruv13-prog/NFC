import React from "react";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { LandingPageRenderer } from "@/components/landing/landing-page-renderer";
import type { LandingPage, LandingPageButton } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PublicLandingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const admin = createAdminClient();

  const { data: page } = await admin
    .from("landing_pages")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (!page) {
    notFound();
  }

  const { data: buttons } = await admin
    .from("landing_page_buttons")
    .select("*")
    .eq("landing_page_id", page.id)
    .eq("is_visible", true)
    .order("sort_order", { ascending: true });

  // Increment view count asynchronously
  await admin
    .from("landing_pages")
    .update({ view_count: (page.view_count || 0) + 1 })
    .eq("id", page.id);

  return (
    <main className="min-h-screen">
      <LandingPageRenderer
        page={page as LandingPage}
        buttons={(buttons as LandingPageButton[]) ?? []}
      />
    </main>
  );
}
