export type GlobalRevocationStatus = "succeeded" | "already_invalid" | "failed";

type AuthError = { status?: number; code?: string };

export interface RevocationAuthClient {
  auth: {
    getSession(): Promise<{
      data: { session: { access_token?: string } | null };
      error?: AuthError | null;
    }>;
    admin: {
      signOut(jwt: string, scope: "global"): Promise<{ error: AuthError | null }>;
    };
    signOut(options: { scope: "local" }): Promise<{ error?: AuthError | null }>;
  };
}

function isAlreadyInvalid(error: AuthError): boolean {
  return error.status === 404
    || (error.status === 403 && ["session_not_found", "user_not_found"].includes(error.code ?? ""));
}

export async function revokeGlobalThenLocal(client: RevocationAuthClient): Promise<GlobalRevocationStatus> {
  let status: GlobalRevocationStatus = "already_invalid";
  try {
    const { data, error } = await client.auth.getSession();
    if (error) {
      status = "failed";
    } else {
      const accessToken = data.session?.access_token;
      if (!accessToken) {
        status = "already_invalid";
      } else {
        try {
          const { error: revokeError } = await client.auth.admin.signOut(accessToken, "global");
          status = !revokeError
            ? "succeeded"
            : isAlreadyInvalid(revokeError)
              ? "already_invalid"
              : "failed";
        } catch {
          status = "failed";
        }
      }
    }
  } catch {
    status = "failed";
  }

  try {
    await client.auth.signOut({ scope: "local" });
  } catch {
    // Local auth cookies are cleared separately from the response.
  }
  return status;
}