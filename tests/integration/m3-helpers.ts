import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, createHmac } from "node:crypto";
import { rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

const projectRoot = fileURLToPath(new URL("../..", import.meta.url));
const loopbackHosts = new Set(["127.0.0.1", "localhost", "::1"]);

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing disposable test setting: ${name}`);
  return value;
}

function localUrl(name: string, protocols: string[]): string {
  const value = required(name);
  const parsed = new URL(value);
  if (!protocols.includes(parsed.protocol) || !loopbackHosts.has(parsed.hostname)) {
    throw new Error(`${name} must reference the disposable loopback stack.`);
  }
  return value;
}

export const testApiUrl = localUrl("TRANSFERTRACK_TEST_SUPABASE_URL", ["http:"]);
export const testDbUrl = localUrl("TRANSFERTRACK_TEST_DB_URL", ["postgres:", "postgresql:"]);
export const testMailpitUrl = localUrl("TRANSFERTRACK_TEST_MAILPIT_URL", ["http:"]);
export const testAppUrl = localUrl("TRANSFERTRACK_TEST_APP_URL", ["http:"]);
export const testProjectId = required("TRANSFERTRACK_TEST_PROJECT_ID");
export const testAnonKey = required("TRANSFERTRACK_TEST_ANON_KEY");
export const testServiceRoleKey = required("TRANSFERTRACK_TEST_SERVICE_ROLE_KEY");

if (!testProjectId.startsWith("tt_test_")) throw new Error("M3 integration tests require an owned disposable project.");

export function userClient(): SupabaseClient<Database> {
  return createClient<Database>(testApiUrl, testAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export function operatorAuthClient(): SupabaseClient<Database> {
  return createClient<Database>(testApiUrl, testServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

export async function createAuthUser(email: string): Promise<{ user: User; password: string }> {
  const password = randomBytes(30).toString("base64url");
  const { data, error } = await operatorAuthClient().auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error("Could not create a synthetic local Auth user.");
  return { user: data.user, password };
}

export async function passwordSession(email: string, password: string): Promise<SupabaseClient<Database>> {
  const client = userClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error("Synthetic local Auth sign-in failed.");
  return client;
}

function decodeBase32(secret: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const normalized = secret.replace(/=+$/g, "").replace(/\s/g, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (const character of normalized) {
    const index = alphabet.indexOf(character);
    if (index < 0) throw new Error("Local MFA enrollment returned an invalid secret encoding.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function currentTotp(secret: string, at = Date.now()): string {
  const counter = BigInt(Math.floor(at / 30_000));
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", decodeBase32(secret)).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary = ((digest[offset] & 0x7f) << 24)
    | ((digest[offset + 1] & 0xff) << 16)
    | ((digest[offset + 2] & 0xff) << 8)
    | (digest[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, "0");
}

export async function enrollAndVerifyTotp(client: SupabaseClient<Database>): Promise<string> {
  const { data: enrollment, error: enrollError } = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Disposable M3 admin",
  });
  if (enrollError || !enrollment.totp?.secret) throw new Error("Local MFA enrollment failed.");
  const { data: challenge, error: challengeError } = await client.auth.mfa.challenge({ factorId: enrollment.id });
  if (challengeError) throw new Error("Local MFA challenge failed.");
  const { error: verifyError } = await client.auth.mfa.verify({
    factorId: enrollment.id,
    challengeId: challenge.id,
    code: currentTotp(enrollment.totp.secret),
  });
  if (verifyError) throw new Error("Local MFA verification failed.");
  const { data: assurance, error: assuranceError } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || assurance.currentLevel !== "aal2") throw new Error("Local MFA did not produce AAL2.");
  return enrollment.totp.secret;
}

export async function accessToken(client: SupabaseClient<Database>): Promise<string> {
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.access_token) throw new Error("Local Auth session has no access token.");
  return data.session.access_token;
}

export class CookieJar {
  private readonly cookies = new Map<string, string>();

  async request(pathOrUrl: string, init: RequestInit = {}): Promise<Response> {
    const target = new URL(pathOrUrl, testAppUrl);
    const headers = new Headers(init.headers);
    const cookie = [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
    if (cookie) headers.set("cookie", cookie);
    const method = (init.method ?? "GET").toUpperCase();
    if (!["GET", "HEAD", "OPTIONS"].includes(method) && !headers.has("origin")) headers.set("origin", testAppUrl);
    const response = await fetch(target, { ...init, headers, redirect: "manual" });
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(";", 1);
      const separator = pair.indexOf("=");
      if (separator < 1) continue;
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    return response;
  }

  cookieHeader(): string {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  valuesContaining(fragment: string): string[] {
    return [...this.cookies.entries()]
      .filter(([name]) => name.includes(fragment))
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([, value]) => value);
  }
}

export function ssrSessionClaims(jar: CookieJar): { sub?: string; aal?: string } {
  const chunks = jar.valuesContaining("auth-token");
  if (chunks.length === 0) return {};
  let encoded = chunks.join("");
  if (encoded.startsWith("base64-")) encoded = encoded.slice(7);
  try {
    const session = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as { access_token?: string };
    const payload = session.access_token?.split(".")[1];
    if (!payload) return {};
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: string; aal?: string };
  } catch {
    return {};
  }
}

export type RunningNextServer = { stop: () => Promise<void> };

export async function startNextServer(adminAuthUserId: string): Promise<RunningNextServer> {
  await rm(fileURLToPath(new URL("../../.next", import.meta.url)), { recursive: true, force: true });
  const port = new URL(testAppUrl).port;
  const nextEntry = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
  const child: ChildProcess = spawn(process.execPath, [nextEntry, "dev", "--hostname", "127.0.0.1", "--port", port], {
    cwd: projectRoot,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "development",
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_APP_URL: testAppUrl,
      NEXT_PUBLIC_SUPABASE_URL: testApiUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: testAnonKey,
      SUPABASE_SERVICE_ROLE_KEY: testServiceRoleKey,
      TRANSFERTRACK_ADMIN_AUTH_USER_ID: adminAuthUserId,
    },
  });
  let diagnostics = "";
  const capture = (chunk: Buffer) => {
    if (diagnostics.length < 32_000) diagnostics += chunk.toString();
  };
  child.stdout?.on("data", capture);
  child.stderr?.on("data", capture);

  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`${testAppUrl}/sign-in`);
      if (response.ok) {
        return {
          stop: async () => {
            if (child.exitCode !== null || !child.pid) return;
            if (process.platform === "win32") {
              await new Promise<void>((resolve) => {
                const killer = spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true, stdio: "ignore" });
                killer.once("close", () => resolve());
                killer.once("error", () => resolve());
              });
            } else {
              child.kill("SIGTERM");
            }
          },
        };
      }
    } catch {
      // Next.js is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  child.kill("SIGKILL");
  const safeDiagnostics = diagnostics
    .replace(/https?:\/\/\S+/g, "[URL]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[JWT]")
    .split(/\r?\n/).filter((line) => /error|failed|ready|started/i.test(line)).slice(-8).join("\n");
  throw new Error(`Disposable Next.js server did not start.${safeDiagnostics ? `\n${safeDiagnostics}` : ""}`);
}

type MailpitMessage = { ID: string; To?: { Address?: string }[] };

export async function findRecoveryEmail(email: string): Promise<string> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const response = await fetch(`${testMailpitUrl}/api/v1/messages?limit=50`);
    if (response.ok) {
      const page = await response.json() as { messages?: MailpitMessage[] };
      for (const summary of page.messages ?? []) {
        if (!summary.To?.some((recipient) => recipient.Address?.toLowerCase() === email.toLowerCase())) continue;
        const messageResponse = await fetch(`${testMailpitUrl}/api/v1/message/${summary.ID}`);
        if (!messageResponse.ok) continue;
        const message = await messageResponse.json() as { Text?: string; HTML?: string };
        const content = `${message.Text ?? ""}\n${message.HTML ?? ""}`.replace(/&amp;/g, "&");
        const match = content.match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/);
        if (match && new URL(match[0]).searchParams.get("type") === "recovery") return match[0];
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("Provider recovery email was not observed in disposable Mailpit.");
}
