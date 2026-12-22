import React from "react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/layout/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireAdmin();
  const supabase = await createClient();
  const { data: settings } = await supabase
    .from("platform_settings")
    .select("platform_name")
    .eq("id", 1)
    .maybeSingle();

  return (
    <AdminShell
      profile={session.profile}
      platformName={settings?.platform_name || "NFC Code"}
    >
      {children}
    </AdminShell>
  );
}
