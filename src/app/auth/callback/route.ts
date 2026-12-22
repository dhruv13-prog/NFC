import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function isAllowlistedAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  const raw = process.env.ADMIN_EMAILS || "";
  const allowlist = raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return allowlist.includes(email.trim().toLowerCase());
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/admin/dashboard";
  const safeNext = next.startsWith("/") ? next : "/admin/dashboard";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  const user = data.user;
  const userEmail = user.email ?? "";

  // Check current profile
  let { data: profile } = await supabase
    .from("profiles")
    .select("id, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  // If service role is configured, allow server-side ADMIN_EMAILS allowlist promotion
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const adminClient = createAdminClient();
    const shouldBeAdmin = isAllowlistedAdminEmail(userEmail);

    if (!profile) {
      const fullName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        userEmail.split("@")[0] ||
        "Admin";
      const avatarUrl =
        (user.user_metadata?.avatar_url as string | undefined) ||
        (user.user_metadata?.picture as string | undefined) ||
        null;

      const { data: created, error: createErr } = await adminClient
        .from("profiles")
        .upsert({
          id: user.id,
          email: userEmail,
          full_name: fullName,
          avatar_url: avatarUrl,
          role: shouldBeAdmin ? "admin" : "customer",
          is_active: true,
        })
        .select("id, role, is_active")
        .single();
      if (createErr) {
        console.error("[auth/callback] profile upsert error:", createErr.message);
      } else if (created) {
        profile = created;
      }
    } else if (shouldBeAdmin && profile.role !== "admin") {
      const { data: promoted, error: promoteErr } = await adminClient
        .from("profiles")
        .update({ role: "admin", is_active: true })
        .eq("id", user.id)
        .select("id, role, is_active")
        .single();
      if (promoteErr) {
        console.error("[auth/callback] admin promote error:", promoteErr.message);
      } else if (promoted) {
        profile = promoted;
      }
    }
  } else {
    console.warn("[auth/callback] SUPABASE_SERVICE_ROLE_KEY is missing");
  }

  // Only active admins may enter /admin/* routes
  if (
    safeNext.startsWith("/admin") &&
    (!profile || profile.role !== "admin" || !profile.is_active)
  ) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      `${origin}/login?error=pending_approval&email=${encodeURIComponent(userEmail)}`
    );
  }

  return NextResponse.redirect(`${origin}${safeNext}`);
}
