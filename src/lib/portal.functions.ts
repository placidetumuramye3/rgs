import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PortalRole } from "@/lib/portal";

export type PortalIdentity = {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  schoolId: string | null;
  avatarUrl: string | null;
  isActive: boolean;
  roles: PortalRole[];
};

/**
 * The signed-in person's profile and roles. Runs behind the auth gate, so the
 * bearer token is always present; RLS scopes both reads to the caller.
 */
export const getPortalIdentity = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PortalIdentity> => {
    const { supabase, userId, claims } = context;

    const email = typeof claims.email === "string" ? claims.email : "";

    const [profileRes, rolesRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone, school_id, avatar_url, is_active")
        .eq("id", userId)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
    ]);

    if (profileRes.error) throw profileRes.error;
    if (rolesRes.error) throw rolesRes.error;

    return {
      userId,
      email,
      fullName: profileRes.data?.full_name ?? "",
      phone: profileRes.data?.phone ?? null,
      schoolId: profileRes.data?.school_id ?? null,
      avatarUrl: profileRes.data?.avatar_url ?? null,
      isActive: profileRes.data?.is_active ?? true,
      roles: (rolesRes.data ?? []).map((row) => row.role as PortalRole),
    };
  });
