import { NextResponse } from "next/server";

export const GENERIC_AUTH_ERROR = "The request could not be completed. Please try again.";
export const GENERIC_SIGN_IN_ERROR = "Sign-in failed. Check your credentials and try again.";
export const GENERIC_ACCESS_ERROR = "Access is currently unavailable.";
export const GENERIC_RECOVERY_MESSAGE = "If the account can use recovery, instructions will be sent by the authentication provider.";

export type SafeErrorCode = "UNAUTHENTICATED" | "ACCESS_DENIED" | "MFA_REQUIRED" | "INVALID_REQUEST" | "UNAVAILABLE";

export class SafeRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: SafeErrorCode,
    message: string = GENERIC_AUTH_ERROR,
  ) {
    super(message);
    this.name = "SafeRequestError";
  }
}

export function safeErrorResponse(error: unknown): NextResponse {
  const safe = error instanceof SafeRequestError
    ? error
    : new SafeRequestError(500, "UNAVAILABLE", GENERIC_AUTH_ERROR);
  return NextResponse.json(
    { ok: false, error: safe.message, code: safe.code },
    { status: safe.status, headers: { "Cache-Control": "private, no-store" } },
  );
}