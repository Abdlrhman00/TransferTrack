import { GENERIC_RECOVERY_MESSAGE } from "@/lib/safe-errors";
import { normalizeEmail } from "@/lib/auth-validation";
import { assertSameOrigin, readJsonObject } from "@/server/auth/request-security";
import { handleSafeRoute, jsonOk } from "@/server/auth/route-helpers";
import { getAuthCallbackUrl } from "@/server/supabase/environment";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleSafeRoute(async () => {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    const email = normalizeEmail(body.email);
    if (email) {
      const supabase = await createSupabaseServerClient();
      try {
        await supabase.auth.resetPasswordForEmail(email, { redirectTo: getAuthCallbackUrl() });
      } catch {
        // Provider failures are intentionally indistinguishable to prevent enumeration.
      }
      return supabase.applyCookies(jsonOk({ message: GENERIC_RECOVERY_MESSAGE }));
    }
    return jsonOk({ message: GENERIC_RECOVERY_MESSAGE });
  });
}
