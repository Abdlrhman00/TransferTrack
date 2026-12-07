import "server-only";

import { getAppOrigin } from "@/server/supabase/environment";
import { GENERIC_AUTH_ERROR, SafeRequestError } from "@/lib/safe-errors";

export function assertSameOrigin(request: Request): void {
  const origin = request.headers.get("origin");
  const configuredOrigin = getAppOrigin();
  const host = request.headers.get("host");
  let expectedHost: string;
  try {
    expectedHost = new URL(configuredOrigin).host;
  } catch {
    throw new SafeRequestError(403, "ACCESS_DENIED", GENERIC_AUTH_ERROR);
  }
  if (!origin || origin !== configuredOrigin || !host || host.toLowerCase() !== expectedHost.toLowerCase()) {
    throw new SafeRequestError(403, "ACCESS_DENIED", GENERIC_AUTH_ERROR);
  }
}

export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new SafeRequestError(415, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new SafeRequestError(400, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new SafeRequestError(400, "INVALID_REQUEST", GENERIC_AUTH_ERROR);
  }
  return body as Record<string, unknown>;
}
