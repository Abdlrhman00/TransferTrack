import { type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getVerifiedAccess, requireAdminIdentity, type ServerSupabase } from "@/server/auth/gates";
import { getAppOrigin } from "@/server/supabase/environment";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const runtime = "nodejs";

function appRedirect(path: string, supabase: ServerSupabase) {
  return supabase.applyCookies(NextResponse.redirect(new URL(path, `${getAppOrigin()}/`)));
}

function signInRedirect(supabase: ServerSupabase, query = "error=access") {
  return appRedirect(`/sign-in?${query}`, supabase);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const supabase = await createSupabaseServerClient();

  let providerError = false;
  if (code) {
    providerError = Boolean((await supabase.auth.exchangeCodeForSession(code)).error);
  } else if (tokenHash && (type === "invite" || type === "recovery" || type === "magiclink")) {
    providerError = Boolean((await supabase.auth.verifyOtp({ token_hash: tokenHash, type: type as EmailOtpType })).error);
  } else {
    return signInRedirect(supabase, "error=provider");
  }
  if (providerError) return signInRedirect(supabase, "error=provider");

  try {
    const access = await getVerifiedAccess(supabase);
    if (access.role === "recipient") {
      return appRedirect("/portal", supabase);
    }
    await requireAdminIdentity(supabase);
    const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) return signInRedirect(supabase);
    if (data.currentLevel !== "aal2") return signInRedirect(supabase, "mfa=required");
    return appRedirect("/admin/access", supabase);
  } catch {
    await supabase.auth.signOut({ scope: "local" });
    return signInRedirect(supabase);
  }
}
