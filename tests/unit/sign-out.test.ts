import { describe, expect, it, vi } from "vitest";
import { revokeGlobalThenLocal, type RevocationAuthClient } from "@/server/auth/revocation";

function client(overrides: {
  session?: { access_token?: string } | null;
  sessionError?: { status?: number; code?: string } | null;
  global?: { error: { status?: number; code?: string } | null } | Error;
  local?: { error: { status?: number; code?: string } | null } | Error;
} = {}): RevocationAuthClient & {
  globalSignOut: ReturnType<typeof vi.fn>;
  localSignOut: ReturnType<typeof vi.fn>;
} {
  const globalSignOut = vi.fn(async () => {
    if (overrides.global instanceof Error) throw overrides.global;
    return overrides.global ?? { error: null };
  });
  const localSignOut = vi.fn(async () => {
    if (overrides.local instanceof Error) throw overrides.local;
    return overrides.local ?? { error: null };
  });
  const getSession = vi.fn(async () => ({
    data: { session: overrides.session === undefined ? { access_token: "access-token" } : overrides.session },
    error: overrides.sessionError ?? null,
  }));
  return {
    auth: {
      getSession,
      admin: { signOut: globalSignOut },
      signOut: localSignOut,
    },
    globalSignOut,
    localSignOut,
  };
}

describe("global sign-out with local cleanup", () => {
  it("reports global success after a successful provider revocation and still performs local cleanup", async () => {
    const auth = client();
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("succeeded");
    expect(auth.globalSignOut).toHaveBeenCalledWith("access-token", "global");
    expect(auth.localSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("reports failure for a provider 5xx and still performs local cleanup", async () => {
    const auth = client({ global: { error: { status: 500, code: "unexpected_failure" } } });
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("failed");
    expect(auth.localSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("reports failure for a provider network exception and still performs local cleanup", async () => {
    const auth = client({ global: new Error("network unavailable") });
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("failed");
    expect(auth.localSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("reports failure for a provider authentication error and still performs local cleanup", async () => {
    const auth = client({ global: { error: { status: 401, code: "bad_jwt" } } });
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("failed");
    expect(auth.localSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("does not claim global success when the provider says the session is already absent", async () => {
    const auth = client({ global: { error: { status: 403, code: "session_not_found" } } });
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("already_invalid");
    expect(auth.localSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("clears local state when no session token exists", async () => {
    const auth = client({ session: null });
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("already_invalid");
    expect(auth.globalSignOut).not.toHaveBeenCalled();
    expect(auth.localSignOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("preserves the global failure outcome if local cleanup itself fails", async () => {
    const auth = client({
      global: { error: { status: 500 } },
      local: new Error("local cleanup failed"),
    });
    await expect(revokeGlobalThenLocal(auth)).resolves.toBe("failed");
    expect(auth.localSignOut).toHaveBeenCalled();
  });
});