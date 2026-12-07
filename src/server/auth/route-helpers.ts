import { NextResponse } from "next/server";
import { safeErrorResponse } from "@/lib/safe-errors";

export async function handleSafeRoute(handler: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    return await handler();
  } catch (error) {
    return safeErrorResponse(error);
  }
}

export function jsonOk(data: Record<string, unknown>, status = 200): NextResponse {
  return NextResponse.json(
    { ok: true, ...data },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}