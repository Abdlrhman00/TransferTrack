import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/supabase/server", () => ({
  createSupabaseServerClient: async () => mocks.client,
}));
vi.mock("@/server/auth/gates", () => ({
  requireAdmin: async () => {
    throw new Error("not an admin");
  },
}));
vi.mock("@/server/auth/request-security", () => ({
  assertSameOrigin: () => undefined,
}));

import { POST } from "@/app/auth/sign-out/route";

function clientWithGlobalResult(
  globalResult: unknown,
  session: { access_token?: string } | null = { access_token: "access-token" },
) {
  const localSignOut = vi.fn(async () => ({ error: null }));
  const globalSignOut = vi.fn(async () => {
    if (globalResult instanceof Error) throw globalResult;
    return globalResult;
  });
  const clearAuthCookies = vi.fn((response: Response & { cookies: { set: (name: string, value: string, options: object) => unknown } }) => {
    response.cookies.set("sb-test-auth-token", "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 0,
      expires: new Date(0),
    });
    return response;
  });
  return {
    auth: {
      getSession: vi.fn(async () => ({ data: { session }, error: null })),
      admin: { signOut: globalSignOut },
      signOut: localSignOut,
      getUser: vi.fn(async () => ({ data: { user: { id: "admin" } } })),
    },
    rpc: vi.fn(async () => ({ error: null })),
    clearAuthCookies,
    localSignOut,
    globalSignOut,
  };
}

beforeEach(() => {
  mocks.client = clientWithGlobalResult({ error: null });
});

describe("sign-out route failure handling", () => {
  it.each([
    ["successful global revocation", { error: null }, "succeeded"],
    ["provider 5xx", { error: { status: 500, code: "unexpected_failure" } }, "failed"],
    ["provider network failure", new Error("network unavailable"), "failed"],
    ["provider authentication error", { error: { status: 401, code: "bad_jwt" } }, "failed"],
    ["provider already-invalid session", { error: { status: 403, code: "session_not_found" } }, "already_invalid"],
  ])("%s clears local cookies and reports the global outcome", async (_label, globalResult, expected) => {
    const client = clientWithGlobalResult(globalResult);
    mocks.client = client;

    const response = await POST(new Request("http://localhost:3000/auth/sign-out", { method: "POST" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      localSessionCleared: true,
      globalRevocation: expected,
      redirectTo: "/sign-in",
    });
    if (expected === "failed") {
      expect(body.message).toBe("Signed out of this browser. Other sessions may remain active.");
    } else {
      expect(body.message).toBe("Signed out.");
    }
    expect(body).not.toHaveProperty("error");
    expect(client.localSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(client.clearAuthCookies).toHaveBeenCalledWith(response);
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((cookie) => cookie.startsWith("sb-test-auth-token=") && /Max-Age=0/i.test(cookie))).toBe(true);
    expect(cookies.some((cookie) => /HttpOnly/i.test(cookie))).toBe(true);
  });

  it("reports already_invalid and still clears local cookies when no access token exists", async () => {
    const client = clientWithGlobalResult({ error: null }, null);
    mocks.client = client;

    const response = await POST(new Request("http://localhost:3000/auth/sign-out", { method: "POST" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.globalRevocation).toBe("already_invalid");
    expect(body.localSessionCleared).toBe(true);
    expect(client.globalSignOut).not.toHaveBeenCalled();
    expect(client.localSignOut).toHaveBeenCalledWith({ scope: "local" });
    expect(response.headers.getSetCookie().some((cookie) => cookie.startsWith("sb-test-auth-token="))).toBe(true);
  });

  it("clears local cookies and returns a generic failure when sign-out response processing throws", async () => {
    const client = clientWithGlobalResult({ error: null });
    let attempts = 0;
    client.clearAuthCookies.mockImplementation((response: Response & { cookies: { set: (name: string, value: string, options: object) => unknown } }) => {
      attempts += 1;
      if (attempts === 1) throw new Error("response internals");
      response.cookies.set("sb-test-auth-token", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
      return response;
    });
    client.localSignOut.mockRejectedValue(new Error("local provider internals"));
    mocks.client = client;

    const response = await POST(new Request("http://localhost:3000/auth/sign-out", { method: "POST" }));
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe("The request could not be completed. Please try again.");
    expect(JSON.stringify(body)).not.toContain("internals");
    expect(client.clearAuthCookies).toHaveBeenCalledTimes(2);
    expect(response.headers.getSetCookie().some((cookie) => cookie.startsWith("sb-test-auth-token="))).toBe(true);
  });
});