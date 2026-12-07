import { randomUUID } from "node:crypto";
import { GENERIC_AUTH_ERROR, SafeRequestError, safeErrorResponse } from "@/lib/safe-errors";
import { isUuid } from "@/server/supabase/environment";
import { requireTotpCode } from "@/lib/auth-validation";
import { requireAdmin, requireAdminIdentity } from "@/server/auth/gates";
import { assertSameOrigin, readJsonObject } from "@/server/auth/request-security";
import { handleSafeRoute, jsonOk } from "@/server/auth/route-helpers";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleSafeRoute(async () => {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    if (!isUuid(body.factorId) || !isUuid(body.challengeId)) {
      throw new SafeRequestError(400, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
    }
    let code: string;
    try {
      code = requireTotpCode(body.code);
    } catch {
      throw new SafeRequestError(400, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
    }

    const supabase = await createSupabaseServerClient();
    await requireAdminIdentity(supabase);
    const { error } = await supabase.auth.mfa.verify({
      factorId: body.factorId,
      challengeId: body.challengeId,
      code,
    });
    if (error) throw new SafeRequestError(403, "MFA_REQUIRED", "Verification failed. Try the current authenticator code.");
    await requireAdmin(supabase);
    const { error: auditError } = await supabase.rpc("record_admin_auth_event", {
      p_event: "mfa_verified",
      p_request_id: randomUUID(),
    });
    if (auditError) {
      await supabase.auth.signOut({ scope: "global" });
      return supabase.applyCookies(safeErrorResponse(new SafeRequestError(500, "UNAVAILABLE")));
    }
    return supabase.applyCookies(jsonOk({ redirectTo: "/admin/access" }));
  });
}
