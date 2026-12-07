import { SafeRequestError } from "@/lib/safe-errors";
import { requireAdminIdentity } from "@/server/auth/gates";
import { assertSameOrigin } from "@/server/auth/request-security";
import { handleSafeRoute, jsonOk } from "@/server/auth/route-helpers";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleSafeRoute(async () => {
    assertSameOrigin(request);
    const supabase = await createSupabaseServerClient();
    await requireAdminIdentity(supabase);

    const { data: factors, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) throw new SafeRequestError(500, "UNAVAILABLE");
    const verifiedFactor = factors.totp.find((candidate) => candidate.status === "verified");
    let factorId = verifiedFactor?.id;
    let enrollment: { qrCode: string; secret: string } | null = null;

    if (!factorId) {
      const unverified = factors.all.find((candidate) => candidate.factor_type === "totp" && candidate.status === "unverified");
      if (unverified) {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: unverified.id });
        if (error) throw new SafeRequestError(500, "UNAVAILABLE");
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "TransferTrack administrator",
      });
      if (error || !data.totp?.secret || !data.totp.qr_code) throw new SafeRequestError(500, "UNAVAILABLE");
      factorId = data.id;
      enrollment = { qrCode: data.totp.qr_code, secret: data.totp.secret };
    }

    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
    if (challengeError) throw new SafeRequestError(500, "UNAVAILABLE");
    return supabase.applyCookies(jsonOk({
      factorId,
      challengeId: challenge.id,
      enrollmentRequired: enrollment !== null,
      ...(enrollment ?? {}),
    }));
  });
}
