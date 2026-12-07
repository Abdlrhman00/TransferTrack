import { GENERIC_AUTH_ERROR, SafeRequestError } from "@/lib/safe-errors";
import { assertSameOrigin, readJsonObject } from "@/server/auth/request-security";
import { handleSafeRoute, jsonOk } from "@/server/auth/route-helpers";
import {
  deactivateRecipientAccess,
  provisionRecipientAccess,
  reactivateRecipientAccess,
  reconcileRecipientAccess,
} from "@/server/services/account-lifecycle";
import { isUuid } from "@/server/supabase/environment";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleSafeRoute(async () => {
    assertSameOrigin(request);
    const body = await readJsonObject(request);
    if (body.action === "reconcile" && isUuid(body.requestId)) {
      const operation = await reconcileRecipientAccess(body.requestId);
      return jsonOk({ operation }, operation.status === "pending" ? 202 : 200);
    }
    if (!isUuid(body.recipientProfileId)) {
      throw new SafeRequestError(400, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
    }
    let operation;
    if (body.action === "invite") operation = await provisionRecipientAccess(body.recipientProfileId);
    else if (body.action === "deactivate") operation = await deactivateRecipientAccess(body.recipientProfileId);
    else if (body.action === "reactivate") operation = await reactivateRecipientAccess(body.recipientProfileId);
    else throw new SafeRequestError(400, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
    return jsonOk({ operation }, operation.status === "pending" ? 202 : 200);
  });
}
