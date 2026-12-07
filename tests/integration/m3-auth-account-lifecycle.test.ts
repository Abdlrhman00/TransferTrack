import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  CookieJar,
  accessToken,
  createAuthUser,
  currentTotp,
  enrollAndVerifyTotp,
  findRecoveryEmail,
  operatorAuthClient,
  passwordSession,
  ssrSessionClaims,
  startNextServer,
  testApiUrl,
  testAppUrl,
  testDbUrl,
  testProjectId,
  type RunningNextServer,
} from "./m3-helpers";

const suffix = testProjectId.slice(-12);
const adminEmail = `tt-m3-admin-${suffix}@fixture.invalid`;
const recipientEmail = `tt-m3-recipient-${suffix}@fixture.invalid`;
const unmappedEmail = `tt-m3-unmapped-${suffix}@fixture.invalid`;

let db: Client;
let nextServer: RunningNextServer;
let adminUserId: string;
let adminPassword: string;
let adminMfaSecret: string;
let adminAal2: SupabaseClient<Database>;
let recipientProfileId: string;
let recipientAuthUserId: string;
let recipientPassword: string;
let recipientDirect: SupabaseClient<Database>;
let adminJar: CookieJar;
let recipientJar: CookieJar;
let inviteRequestId: string;
let adminAal1CookieHeaders: string[];

async function createProfile(name: string, email: string): Promise<string> {
  const { data, error } = await adminAal2.from("recipient_profiles").insert({ name, email }).select("id").single();
  if (error) throw new Error("Could not create a synthetic recipient profile through admin RLS.");
  return data.id;
}

async function json(response: Response): Promise<{
  ok?: boolean;
  code?: string;
  error?: string;
  redirectTo?: string;
  message?: string;
  factorId?: string;
  challengeId?: string;
  enrollmentRequired?: boolean;
  localSessionCleared?: boolean;
  globalRevocation?: string;
  operation?: { status: string; requestId: string; message: string; stage?: string };
}> {
  return response.json();
}

async function signInJar(email: string, password: string): Promise<{ jar: CookieJar; response: Response; body: Awaited<ReturnType<typeof json>> }> {
  const jar = new CookieJar();
  const response = await jar.request("/auth/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return { jar, response, body: await json(response) };
}

async function elevateAdminJar(jar: CookieJar): Promise<void> {
  const preparedResponse = await jar.request("/auth/mfa/prepare", { method: "POST" });
  const prepared = await json(preparedResponse);
  if (!preparedResponse.ok || !prepared.factorId || !prepared.challengeId) throw new Error("Next.js MFA preparation failed.");
  const verifiedResponse = await jar.request("/auth/mfa/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ factorId: prepared.factorId, challengeId: prepared.challengeId, code: currentTotp(adminMfaSecret) }),
  });
  if (!verifiedResponse.ok) throw new Error("Next.js MFA challenge did not produce AAL2.");
}

describe("M3 real local Auth, SSR, PostgREST, and lifecycle integration", () => {
  beforeAll(async () => {
    db = new Client({ connectionString: testDbUrl });
    await db.connect();

    const admin = await createAuthUser(adminEmail);
    adminUserId = admin.user.id;
    adminPassword = admin.password;
    adminAal2 = await passwordSession(adminEmail, adminPassword);
    adminMfaSecret = await enrollAndVerifyTotp(adminAal2);

    await db.query("begin");
    try {
      await db.query("insert into private.user_access(auth_user_id,role,recipient_profile_id) values($1,'admin',null)", [adminUserId]);
      await db.query(
        "insert into public.activity_logs(actor_auth_user_id,action,target_type,target_key,summary,changes,request_id) values(null,'auth_operation.admin_bootstrap','auth_operation',$1,'Local test administrator bootstrapped','{}',$2)",
        [adminUserId, randomUUID()],
      );
      await db.query("commit");
    } catch (error) {
      await db.query("rollback");
      throw error;
    }
    recipientProfileId = await createProfile("M3 Integration Recipient", recipientEmail);
    const { data: resolvedAccess, error: resolveError } = await adminAal2.rpc("resolve_user_access").maybeSingle();
    if (resolveError || resolvedAccess?.role !== "admin") throw new Error("Direct AAL2 admin identity resolution failed before Next.js startup.");
    const { data: assurance, error: assuranceError } = await adminAal2.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError || assurance.currentLevel !== "aal2") throw new Error("Direct AAL2 session assurance failed before Next.js startup.");

    nextServer = await startNextServer(adminUserId);
    const signIn = await signInJar(adminEmail, adminPassword);
    adminAal1CookieHeaders = signIn.response.headers.getSetCookie();
    const sessionClaims = ssrSessionClaims(signIn.jar);
    if (sessionClaims.sub !== adminUserId) {
      throw new Error(`SSR session did not belong to the configured admin (subject present: ${Boolean(sessionClaims.sub)}, assurance: ${sessionClaims.aal ?? "missing"}, cookies: ${adminAal1CookieHeaders.length}, diagnostic: ${signIn.response.headers.get("x-tt-auth-diagnostic") ?? "none"}, code: ${signIn.body.code ?? "none"}).`);
    }
    if (signIn.response.status !== 403 || signIn.body.code !== "MFA_REQUIRED") {
      throw new Error(`AAL1 admin was not challenged by Next.js (status ${signIn.response.status}, code ${signIn.body.code ?? "none"}, diagnostic ${signIn.response.headers.get("x-tt-auth-diagnostic") ?? "none"}).`);
    }
    adminJar = signIn.jar;
    await elevateAdminJar(adminJar);
    const protectedResponse = await adminJar.request("/admin/access");
    if (!protectedResponse.ok) throw new Error("AAL2 admin could not enter protected Next.js access management.");
  }, 120_000);

  afterAll(async () => {
    await nextServer?.stop();
    await db?.end();
  });

  it("denies unauthenticated navigation, protected mutations, and cross-origin requests", async () => {
    const anonymous = new CookieJar();
    const navigation = await anonymous.request("/portal");
    expect([307, 308]).toContain(navigation.status);
    expect(navigation.headers.get("location")).toContain("/sign-in");

    const mutation = await anonymous.request("/api/admin/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "invite", recipientProfileId }),
    });
    expect(mutation.status).toBe(401);
    expect((await json(mutation)).error).not.toContain(adminEmail);

    const foreign = await anonymous.request("/auth/recovery", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example.com" },
      body: JSON.stringify({ email: recipientEmail }),
    });
    expect(foreign.status).toBe(403);
  });

  it("requires genuine AAL2 in Next.js and direct PostgREST, with HTTP-only session cookies", async () => {
    expect(adminAal1CookieHeaders.length).toBeGreaterThan(0);
    for (const cookie of adminAal1CookieHeaders) {
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
      expect(cookie).toMatch(/Path=\//i);
    }
    expect((await adminJar.request("/admin/access")).status).toBe(200);

    const aal1 = await passwordSession(adminEmail, adminPassword);
    const token = await accessToken(aal1);
    const auditResponse = await fetch(`${testApiUrl}/rest/v1/activity_logs?select=id`, {
      headers: { apikey: process.env.TRANSFERTRACK_TEST_ANON_KEY!, authorization: `Bearer ${token}` },
    });
    expect(auditResponse.status).toBe(200);
    expect(await auditResponse.json()).toEqual([]);
    const { data: deniedAccounts, error: deniedError } = await aal1.rpc("list_recipient_accounts");
    expect(deniedAccounts).toBeNull();
    expect(deniedError).not.toBeNull();

    const { data: allowedAccounts, error: allowedError } = await adminAal2.rpc("list_recipient_accounts");
    expect(allowedError).toBeNull();
    expect(allowedAccounts?.some((account) => account.recipient_profile_id === recipientProfileId)).toBe(true);
  });

  it("invites and maps the exact provider UUID, then enforces recipient authorization", async () => {
    const response = await adminJar.request("/api/admin/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "invite", recipientProfileId }),
    });
    const body = await json(response);
    inviteRequestId = body.operation!.requestId;
    if (body.operation?.status !== "invited") {
      const audit = await db.query("select action,summary from public.activity_logs where request_id=$1 order by id", [inviteRequestId]);
      const providerUsers = await operatorAuthClient().auth.admin.listUsers();
      throw new Error(`Invitation did not complete (status ${response.status}, stage ${body.operation?.stage ?? "none"}, message ${body.operation?.message ?? "none"}, actions ${audit.rows.map((row) => row.action).join(",")}, users ${providerUsers.data?.users.length ?? 0}).`);
    }
    expect(response.status).toBe(200);
    expect(body.operation?.status).toBe("invited");

    const mapped = await db.query<{ auth_user_id: string }>(
      "select ua.auth_user_id from private.user_access ua join auth.users au on au.id=ua.auth_user_id where ua.recipient_profile_id=$1 and ua.role='recipient' and lower(au.email)=lower($2)",
      [recipientProfileId, recipientEmail],
    );
    expect(mapped.rowCount).toBe(1);
    recipientAuthUserId = mapped.rows[0].auth_user_id;

    recipientPassword = (await createAuthUser(unmappedEmail)).password;
    const { error: passwordError } = await operatorAuthClient().auth.admin.updateUserById(recipientAuthUserId, { password: recipientPassword, email_confirm: true });
    expect(passwordError).toBeNull();
    recipientDirect = await passwordSession(recipientEmail, recipientPassword);
    const { data: ownProfile, error: ownError } = await recipientDirect.from("recipient_profile_self").select("id,name");
    expect(ownError).toBeNull();
    expect(ownProfile).toEqual([{ id: recipientProfileId, name: "M3 Integration Recipient" }]);

    const signIn = await signInJar(recipientEmail, recipientPassword);
    expect(signIn.response.status).toBe(200);
    expect(signIn.body.redirectTo).toBe("/portal");
    recipientJar = signIn.jar;
    expect((await recipientJar.request("/portal")).status).toBe(200);
    const adminDenied = await recipientJar.request("/admin/access");
    if ([307, 308].includes(adminDenied.status)) {
      expect(adminDenied.headers.get("location")).toContain("/sign-in");
    } else {
      expect(await adminDenied.text()).not.toContain("Provider operation outcomes");
    }

    const adminAction = await recipientJar.request("/api/admin/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "deactivate", recipientProfileId }),
    });
    expect(adminAction.status).toBe(403);
  });

  it("rejects duplicate and incorrect mappings and denies an unmapped Auth account", async () => {
    const duplicateProfileId = await createProfile("M3 Duplicate Recipient", recipientEmail);
    const duplicateRequestId = randomUUID();
    const { error: intentError } = await adminAal2.rpc("begin_recipient_invitation", {
      p_recipient_profile_id: duplicateProfileId,
      p_request_id: duplicateRequestId,
    });
    expect(intentError).toBeNull();
    const { error: duplicateError } = await adminAal2.rpc("complete_recipient_invitation", {
      p_recipient_profile_id: duplicateProfileId,
      p_auth_user_id: recipientAuthUserId,
      p_request_id: duplicateRequestId,
    });
    expect(duplicateError).not.toBeNull();
    const duplicateMapping = await db.query("select 1 from private.user_access where recipient_profile_id=$1", [duplicateProfileId]);
    expect(duplicateMapping.rowCount).toBe(0);

    const other = await createAuthUser(`tt-m3-other-${suffix}@fixture.invalid`);
    const incorrectRequestId = randomUUID();
    await adminAal2.rpc("begin_recipient_invitation", {
      p_recipient_profile_id: duplicateProfileId,
      p_request_id: incorrectRequestId,
    });
    const { error: incorrectError } = await adminAal2.rpc("complete_recipient_invitation", {
      p_recipient_profile_id: duplicateProfileId,
      p_auth_user_id: other.user.id,
      p_request_id: incorrectRequestId,
    });
    expect(incorrectError).not.toBeNull();

    const unmapped = await signInJar(unmappedEmail, recipientPassword);
    expect(unmapped.response.status).toBe(403);
    expect(unmapped.body.error).toBe("Access is currently unavailable.");
    expect((await unmapped.jar.request("/portal")).status).toBe(307);
  });

  it("denies a deactivated recipient on the next request with an existing token, then restores only its mapped scope", async () => {
    expect((await recipientJar.request("/portal")).status).toBe(200);
    const response = await adminJar.request("/api/admin/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "deactivate", recipientProfileId }),
    });
    expect((await json(response)).operation?.status).toBe("deactivated");
    expect([307, 308]).toContain((await recipientJar.request("/portal")).status);
    const { data: deniedRows, error: deniedError } = await recipientDirect.from("recipient_profile_self").select("id");
    expect(deniedError).toBeNull();
    expect(deniedRows).toEqual([]);
    const status = await db.query<{ is_active: boolean }>("select is_active from public.recipient_profiles where id=$1", [recipientProfileId]);
    expect(status.rows[0].is_active).toBe(false);

    const reactivated = await adminJar.request("/api/admin/access", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "reactivate", recipientProfileId }),
    });
    expect((await json(reactivated)).operation?.status).toBe("reactivated");
    expect((await recipientJar.request("/portal")).status).toBe(200);
    const { data: restoredRows } = await recipientDirect.from("recipient_profile_self").select("id");
    expect(restoredRows).toEqual([{ id: recipientProfileId }]);
  });

  it("uses provider-managed recovery with the exact configured callback and safe generic responses", async () => {
    const knownJar = new CookieJar();
    const known = await knownJar.request("/auth/recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: recipientEmail }),
    });
    const unknown = await new CookieJar().request("/auth/recovery", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: `tt-m3-missing-${suffix}@fixture.invalid` }),
    });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect((await json(known)).message).toBe((await json(unknown)).message);

    const providerLink = await findRecoveryEmail(recipientEmail);
    const providerUrl = new URL(providerLink);
    expect(providerUrl.searchParams.get("redirect_to")).toBe(`${testAppUrl}/auth/callback`);
    const providerResponse = await fetch(providerLink, { redirect: "manual" });
    expect([301, 302, 303, 307, 308]).toContain(providerResponse.status);
    const callback = providerResponse.headers.get("location");
    expect(callback).toBeTruthy();
    const callbackUrl = new URL(callback!);
    const callbackResponse = await knownJar.request(callback!);
    expect([307, 308]).toContain(callbackResponse.status);
    if (!callbackResponse.headers.get("location")?.includes("/portal")) {
      throw new Error(`Recovery callback did not reach portal (code ${callbackUrl.searchParams.has("code")}, token_hash ${callbackUrl.searchParams.has("token_hash")}, type ${callbackUrl.searchParams.get("type") ?? "none"}).`);
    }
    expect(callbackResponse.headers.get("location")).toContain("/portal");
  });

  it("records attributed, correlated, idempotent lifecycle audits without secrets", async () => {
    const events = await db.query<{
      actor_auth_user_id: string;
      action: string;
      request_id: string;
      summary: string;
      changes: Record<string, unknown>;
    }>("select actor_auth_user_id,action,request_id,summary,changes from public.activity_logs where request_id=$1 order by id", [inviteRequestId]);
    expect(events.rows.map((event) => event.action)).toEqual([
      "auth_operation.invite_intent",
      "recipient_profile.provision_link",
      "auth_operation.invite_succeeded",
    ]);
    for (const event of events.rows) {
      expect(event.actor_auth_user_id).toBe(adminUserId);
      expect(event.request_id).toBe(inviteRequestId);
      const serialized = `${event.summary}${JSON.stringify(event.changes)}`.toLowerCase();
      expect(serialized).not.toMatch(/password|token|secret|https?:\/\//);
    }
  });

  it("denies direct recipient role escalation and transfer/profile mutations", async () => {
    const token = await accessToken(recipientDirect);
    const response = await fetch(`${testApiUrl}/rest/v1/recipient_profiles?id=eq.${recipientProfileId}`, {
      method: "PATCH",
      headers: {
        apikey: process.env.TRANSFERTRACK_TEST_ANON_KEY!,
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        prefer: "return=representation",
      },
      body: JSON.stringify({ name: "Recipient escalation" }),
    });
    expect([401, 403]).toContain(response.status);
    if (response.status === 200) expect(await response.json()).toEqual([]);
    const profile = await db.query<{ name: string }>("select name from public.recipient_profiles where id=$1", [recipientProfileId]);
    expect(profile.rows[0].name).toBe("M3 Integration Recipient");

    const { data: adminData, error: adminError } = await recipientDirect.rpc("list_recipient_accounts");
    expect(adminData).toBeNull();
    expect(adminError).not.toBeNull();
    const privateResponse = await fetch(`${testApiUrl}/rest/v1/user_access?select=*`, {
      headers: { apikey: process.env.TRANSFERTRACK_TEST_ANON_KEY!, authorization: `Bearer ${token}` },
    });
    expect(privateResponse.status).toBe(404);
  });

  it("securely signs out and keeps invalid sign-in errors generic", async () => {
    const signedIn = await signInJar(recipientEmail, recipientPassword);
    expect(signedIn.response.status).toBe(200);
    const signedOut = await signedIn.jar.request("/auth/sign-out", { method: "POST" });
    expect(signedOut.status).toBe(200);
    const signOutBody = await json(signedOut);
    expect(signOutBody).toMatchObject({
      ok: true,
      localSessionCleared: true,
      globalRevocation: "succeeded",
      redirectTo: "/sign-in",
    });
    expect(signedIn.jar.cookieHeader()).not.toMatch(/sb-[^=]+-auth-token/);
    expect([307, 308]).toContain((await signedIn.jar.request("/portal")).status);

    const wrongKnown = await signInJar(recipientEmail, "definitely-not-the-fixture-password");
    const wrongUnknown = await signInJar(`tt-m3-missing-${suffix}@fixture.invalid`, "definitely-not-the-fixture-password");
    expect(wrongKnown.response.status).toBe(401);
    expect(wrongUnknown.response.status).toBe(401);
    expect(wrongKnown.body.error).toBe(wrongUnknown.body.error);
    expect(wrongKnown.body.error).not.toContain(recipientEmail);
  });
});
