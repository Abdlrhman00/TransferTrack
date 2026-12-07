import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const cookieState = vi.hoisted(() => ({
  all: [] as { name: string; value: string }[],
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => cookieState.all,
    set: vi.fn(),
  }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  cookieState.all = [];
});

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anon-key");
  vi.stubEnv("NODE_ENV", "test");
});

describe("local Supabase auth cookie cleanup", () => {
  it("expires every chunked auth-token cookie with the secure app cookie policy", async () => {
    cookieState.all = [
      { name: "sb-project-ref-auth-token", value: "root" },
      { name: "sb-project-ref-auth-token.0", value: "chunk" },
      { name: "sb-project-ref-auth-token-code-verifier", value: "verifier" },
      { name: "unrelated", value: "keep" },
    ];
    const { createSupabaseServerClient } = await import("@/server/supabase/server");
    const client = await createSupabaseServerClient();
    const set = vi.fn();
    const response = { cookies: { set } } as unknown as Parameters<typeof client.clearAuthCookies>[0];
    client.clearAuthCookies(response);

    expect(set).toHaveBeenCalledTimes(3);
    const names = set.mock.calls.map(([name]) => name).sort();
    expect(names).toEqual([
      "sb-project-ref-auth-token",
      "sb-project-ref-auth-token-code-verifier",
      "sb-project-ref-auth-token.0",
    ].sort());
    for (const [, value, options] of set.mock.calls) {
      expect(value).toBe("");
      expect(options).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
    }
  });
});