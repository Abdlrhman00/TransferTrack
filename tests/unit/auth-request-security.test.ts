import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { GENERIC_AUTH_ERROR, SafeRequestError, safeErrorResponse } from "@/lib/safe-errors";
import { assertSameOrigin } from "@/server/auth/request-security";
import { getAppOrigin, getAuthCallbackUrl } from "@/server/supabase/environment";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("authentication request security", () => {
  it("uses only the configured application origin for Auth callbacks", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://transfers.example.com");
    expect(getAppOrigin()).toBe("https://transfers.example.com");
    expect(getAuthCallbackUrl()).toBe("https://transfers.example.com/auth/callback");
  });

  it("rejects insecure non-loopback and path-bearing origins", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://evil.example.com");
    expect(() => getAppOrigin()).toThrow("Application origin is not configured safely.");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://transfers.example.com/unexpected");
    expect(() => getAppOrigin()).toThrow("Application origin is not configured safely.");
  });

  it("accepts a same-origin mutation and rejects missing, foreign, or spoofed origins", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://transfers.example.com");
    const valid = new Request("https://transfers.example.com/auth/sign-out", {
      method: "POST",
      headers: { Origin: "https://transfers.example.com", Host: "transfers.example.com" },
    });
    expect(() => assertSameOrigin(valid)).not.toThrow();
    for (const origin of [null, "https://evil.example.com", "https://transfers.example.com.evil.example.com"]) {
      const request = new Request("https://transfers.example.com/auth/sign-out", {
        method: "POST",
        headers: origin
          ? { Origin: origin, Host: "transfers.example.com" }
          : { Host: "transfers.example.com" },
      });
      expect(() => assertSameOrigin(request)).toThrow(SafeRequestError);
    }
  });

  it("rejects a configured Origin when the request Host is not the configured host", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://transfers.example.com");
    const request = new Request("https://internal.example.com/auth/sign-out", {
      method: "POST",
      headers: { Origin: "https://transfers.example.com", Host: "internal.example.com" },
    });
    expect(() => assertSameOrigin(request)).toThrow(SafeRequestError);
  });

  it("never serializes raw provider or database errors", async () => {
    const response = safeErrorResponse(new Error("password=secret token=private"));
    expect(response.status).toBe(500);
    const text = await response.text();
    expect(text).toContain(GENERIC_AUTH_ERROR);
    expect(text).not.toContain("password");
    expect(text).not.toContain("private");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
