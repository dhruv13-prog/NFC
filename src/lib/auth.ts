import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function getSessionProfile(): Promise<{
  userId: string;
  email: string;
  profile: Profile;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile,
  };
}

/**
 * Enforces authenticated admin access inside Server Components & Route Handlers.
 */
export async function requireAdmin(): Promise<{
  userId: string;
  email: string;
  profile: Profile;
}> {
  const session = await getSessionProfile();

  if (!session || session.profile.role !== "admin" || !session.profile.is_active) {
    redirect("/login?error=unauthorized");
  }

  return session;
}

/**
 * Non-redirecting API guard that returns null if the caller is not an active admin.
 */
export async function verifyAdminApi() {
  const session = await getSessionProfile();
  if (!session || session.profile.role !== "admin" || !session.profile.is_active) {
    return null;
  }
  return session;
}
