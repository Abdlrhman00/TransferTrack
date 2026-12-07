import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { GENERIC_SIGN_IN_ERROR, SafeRequestError, safeErrorResponse } from "@/lib/safe-errors";
import { normalizeEmail, requirePassword } from "@/lib/auth-validation";
import { getVerifiedAccess, requireAdminIdentity, requireRecipient } from "@/server/auth/gates";
import { assertSameOrigin, readJsonObject } from "@/server/auth/request-security";
import { handleSafeRoute, jsonOk } from "@/server/auth/route-helpers";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleSafeRoute(async () => {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    const email = normalizeEmail(body.email);
    let password: string;
    try {
      password = requirePassword(body.password);
    } catch {
      throw new SafeRequestError(401, "UNAUTHENTICATED", GENERIC_SIGN_IN_ERROR);
    }
    if (!email) throw new SafeRequestError(401, "UNAUTHENTICATED", GENERIC_SIGN_IN_ERROR);

    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new SafeRequestError(401, "UNAUTHENTICATED", GENERIC_SIGN_IN_ERROR);

    try {
      const access = await getVerifiedAccess(supabase);
      if (access.role === "recipient") {
        await requireRecipient(supabase);
        return supabase.applyCookies(jsonOk({ redirectTo: "/portal" }));
      }

      await requireAdminIdentity(supabase);
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw new SafeRequestError(500, "UNAVAILABLE");
      if (assurance.currentLevel !== "aal2") {
        return supabase.applyCookies(
          NextResponse.json(
            { ok: false, code: "MFA_REQUIRED", error: "Additional verification is required." },
            { status: 403, headers: { "Cache-Control": "private, no-store" } },
          ),
        );
      }
      const { error: auditError } = await supabase.rpc("record_admin_auth_event", {
        p_event: "sign_in",
        p_request_id: randomUUID(),
      });
      if (auditError) throw new SafeRequestError(500, "UNAVAILABLE");
      return supabase.applyCookies(jsonOk({ redirectTo: "/admin/access" }));
    } catch (error) {
      if (!(error instanceof SafeRequestError && error.code === "MFA_REQUIRED")) {
        await supabase.auth.signOut({ scope: "local" });
      }
      const response = safeErrorResponse(error);
      return supabase.applyCookies(response);
    }
  });
}
