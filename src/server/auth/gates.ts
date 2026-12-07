import "server-only";

import type { User } from "@supabase/supabase-js";
import { GENERIC_ACCESS_ERROR, GENERIC_AUTH_ERROR, SafeRequestError } from "@/lib/safe-errors";
import { getConfiguredAdminAuthUserId } from "@/server/supabase/environment";
import { createSupabaseServerClient } from "@/server/supabase/server";

export type ServerSupabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type VerifiedAccess = {
  supabase: ServerSupabase;
  user: User;
  role: "admin" | "recipient";
  recipientProfileId: string | null;
};

function deny(status: number, code: "UNAUTHENTICATED" | "ACCESS_DENIED" | "MFA_REQUIRED", message: string): never {
  throw new SafeRequestError(status, code, message);
}

export async function getVerifiedAccess(supabase: ServerSupabase): Promise<VerifiedAccess> {
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) deny(401, "UNAUTHENTICATED", GENERIC_ACCESS_ERROR);

  const { data, error } = await supabase.rpc("resolve_user_access").maybeSingle();
  if (error) throw new SafeRequestError(500, "UNAVAILABLE", GENERIC_AUTH_ERROR);
  if (!data || (data.role !== "admin" && data.role !== "recipient") || !data.is_active) {
    deny(403, "ACCESS_DENIED", GENERIC_ACCESS_ERROR);
  }
  if (data.role === "recipient" && !data.recipient_profile_id) {
    deny(403, "ACCESS_DENIED", GENERIC_ACCESS_ERROR);
  }
  return { supabase, user, role: data.role, recipientProfileId: data.recipient_profile_id };
}

export async function requireAdminIdentity(supabase: ServerSupabase): Promise<VerifiedAccess> {
  const access = await getVerifiedAccess(supabase);
  if (access.role !== "admin" || access.user.id !== getConfiguredAdminAuthUserId()) {
    deny(403, "ACCESS_DENIED", GENERIC_ACCESS_ERROR);
  }
  return access;
}

export async function requireAdmin(supabase: ServerSupabase): Promise<VerifiedAccess> {
  const access = await requireAdminIdentity(supabase);
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || data.currentLevel !== "aal2") {
    deny(403, "MFA_REQUIRED", "Additional verification is required.");
  }
  return access;
}

export async function requireRecipient(supabase: ServerSupabase): Promise<VerifiedAccess & { recipientProfileId: string }> {
  const access = await getVerifiedAccess(supabase);
  if (access.role !== "recipient" || !access.recipientProfileId) {
    deny(403, "ACCESS_DENIED", GENERIC_ACCESS_ERROR);
  }
  return { ...access, recipientProfileId: access.recipientProfileId };
}

export async function requireCurrentAdmin() {
  return requireAdmin(await createSupabaseServerClient());
}

export async function requireCurrentRecipient() {
  return requireRecipient(await createSupabaseServerClient());
}
