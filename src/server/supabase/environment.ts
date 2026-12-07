import "server-only";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error("Application authentication is not configured.");
  return value;
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function getSupabaseConfiguration(): { url: string; anonKey: string } {
  const url = required("NEXT_PUBLIC_SUPABASE_URL").replace(/\/$/, "");
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Application authentication is not configured.");
  }
  return { url, anonKey: required("NEXT_PUBLIC_SUPABASE_ANON_KEY") };
}

export function getServiceRoleKey(): string {
  return required("SUPABASE_SERVICE_ROLE_KEY");
}

export function getConfiguredAdminAuthUserId(): string {
  const value = required("TRANSFERTRACK_ADMIN_AUTH_USER_ID");
  if (!isUuid(value)) throw new Error("Application authentication is not configured.");
  return value;
}

export function getAppOrigin(): string {
  const value = required("NEXT_PUBLIC_APP_URL");
  const parsed = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
  if (
    parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash
    || (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && loopback))
  ) {
    throw new Error("Application origin is not configured safely.");
  }
  return parsed.origin;
}

export function getAuthCallbackUrl(): string {
  return new URL("/auth/callback", `${getAppOrigin()}/`).toString();
}
