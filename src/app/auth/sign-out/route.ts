import { randomUUID } from "node:crypto";
import { requireAdmin } from "@/server/auth/gates";
import { revokeGlobalThenLocal } from "@/server/auth/revocation";
import { assertSameOrigin } from "@/server/auth/request-security";
import { jsonOk } from "@/server/auth/route-helpers";
import { safeErrorResponse } from "@/lib/safe-errors";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> | null = null;
  try {
    assertSameOrigin(request);
    supabase = await createSupabaseServerClient();

    try {
      await requireAdmin(supabase);
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.rpc("record_admin_auth_event", { p_event: "sign_out", p_request_id: randomUUID() });
      }
    } catch {
      // Sign-out must still clear the local session when role checks fail.
    }

    const globalRevocation = await revokeGlobalThenLocal(supabase);
    return supabase.clearAuthCookies(jsonOk({
      redirectTo: "/sign-in",
      localSessionCleared: true,
      globalRevocation,
      message: globalRevocation === "failed"
        ? "Signed out of this browser. Other sessions may remain active."
        : "Signed out.",
    }));
  } catch (error) {
    if (supabase) {
      try {
        await supabase.auth.signOut({ scope: "local" });
      } catch {
        // Local cookies are cleared on the response regardless of provider failure.
      }
      return supabase.clearAuthCookies(safeErrorResponse(error));
    }
    return safeErrorResponse(error);
  }
}