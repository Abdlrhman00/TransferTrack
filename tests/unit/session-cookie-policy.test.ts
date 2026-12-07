import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("SSR session cookie policy", () => {
  it("uses app-scoped HTTP-only SameSite=Lax cookies", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const { sessionCookieOptions } = await import("@/server/supabase/server");
    expect(sessionCookieOptions.httpOnly).toBe(true);
    expect(sessionCookieOptions.sameSite).toBe("lax");
    expect(sessionCookieOptions.path).toBe("/");
    expect(sessionCookieOptions.secure).toBe(false);
  });

  it("requires Secure cookies in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { sessionCookieOptions } = await import("@/server/supabase/server");
    expect(sessionCookieOptions.secure).toBe(true);
  });
});
