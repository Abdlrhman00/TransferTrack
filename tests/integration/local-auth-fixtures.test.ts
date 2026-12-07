import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type FixtureDefinition = {
  label: "admin" | "recipient-active" | "recipient-inactive" | "unmapped";
  emailSuffix: string;
};

type AuthUser = { id: string; email?: string };
type CreatedFixture = { definition: FixtureDefinition; user: AuthUser; password: string };

const fixtureDefinitions: FixtureDefinition[] = [
  { label: "admin", emailSuffix: "admin" },
  { label: "recipient-active", emailSuffix: "recipient-a" },
  { label: "recipient-active", emailSuffix: "recipient-b" },
  { label: "recipient-inactive", emailSuffix: "recipient-inactive" },
  { label: "unmapped", emailSuffix: "unmapped" },
];

const apiUrl = process.env.TRANSFERTRACK_TEST_SUPABASE_URL;
const anonKey = process.env.TRANSFERTRACK_TEST_ANON_KEY;
const serviceRoleKey = process.env.TRANSFERTRACK_TEST_SERVICE_ROLE_KEY;
const projectSuffix = process.env.TRANSFERTRACK_TEST_PROJECT_ID?.slice(-12);
const created: CreatedFixture[] = [];

function requiredEnvironment(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing isolated local test value: ${name}`);
  return value;
}

async function adminRequest(path: string, method: string, body?: unknown): Promise<Response> {
  return fetch(`${requiredEnvironment(apiUrl, "API URL")}/auth/v1/admin/${path}`, {
    method,
    headers: {
      apikey: requiredEnvironment(serviceRoleKey, "local service key"),
      authorization: `Bearer ${requiredEnvironment(serviceRoleKey, "local service key")}`,
      "content-type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function removeFixtures(): Promise<void> {
  const fixtures = created.splice(0).reverse();
  const failures: string[] = [];
  for (const fixture of fixtures) {
    const response = await adminRequest(`users/${fixture.user.id}`, "DELETE");
    if (!response.ok && response.status !== 404) failures.push(fixture.definition.emailSuffix);
  }
  if (failures.length > 0) throw new Error(`Could not remove ${failures.length} synthetic Auth fixture account(s).`);
}

async function createFixtures(): Promise<void> {
  const suffix = requiredEnvironment(projectSuffix, "test project identifier");
  for (const definition of fixtureDefinitions) {
    const email = `tt-${definition.emailSuffix}-${suffix}@fixture.invalid`;
    const password = randomBytes(30).toString("base64url");
    const response = await adminRequest("users", "POST", { email, password, email_confirm: true });
    if (!response.ok) {
      await removeFixtures();
      throw new Error(`Could not create synthetic Auth fixture ${definition.emailSuffix} (HTTP ${response.status}).`);
    }
    const payload = await response.json() as { user?: AuthUser } & AuthUser;
    const user = payload.user ?? payload;
    if (!user.id || user.email !== email) {
      await removeFixtures();
      throw new Error(`Supabase Auth returned an invalid synthetic fixture ${definition.emailSuffix}.`);
    }
    created.push({ definition, user, password });
  }
}

async function authenticateFixture(fixture: CreatedFixture): Promise<{ id: string; aal: string; role: string; appMetadata: Record<string, unknown> }> {
  const response = await fetch(`${requiredEnvironment(apiUrl, "API URL")}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: requiredEnvironment(anonKey, "local anon key"),
      "content-type": "application/json",
    },
    body: JSON.stringify({ email: fixture.user.email, password: fixture.password }),
  });
  if (!response.ok) throw new Error(`Synthetic Auth fixture sign-in failed (HTTP ${response.status}).`);
  const payload = await response.json() as { access_token?: string; user?: AuthUser & { app_metadata?: Record<string, unknown> } };
  if (!payload.access_token || payload.user?.id !== fixture.user.id) throw new Error("Synthetic Auth session did not match its created fixture.");
  const encodedPayload = payload.access_token.split(".")[1];
  if (!encodedPayload) throw new Error("Synthetic Auth session was not a JWT.");
  const claims = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as { sub?: string; aal?: string; role?: string };
  if (claims.sub !== fixture.user.id) throw new Error("Synthetic Auth JWT subject did not match its created fixture.");
  return { id: claims.sub, aal: claims.aal ?? "", role: claims.role ?? "", appMetadata: payload.user?.app_metadata ?? {} };
}

describe("isolated local Supabase Auth fixture bootstrap", () => {
  beforeAll(async () => createFixtures());
  afterAll(async () => removeFixtures());

  it("creates two active recipient fixtures plus inactive, admin, and unmapped identities", () => {
    expect(created.filter(({ definition }) => definition.label === "recipient-active")).toHaveLength(2);
    expect(created.filter(({ definition }) => definition.label === "recipient-inactive")).toHaveLength(1);
    expect(created.filter(({ definition }) => definition.label === "admin")).toHaveLength(1);
    expect(created.filter(({ definition }) => definition.label === "unmapped")).toHaveLength(1);
    expect(new Set(created.map(({ user }) => user.id)).size).toBe(fixtureDefinitions.length);
  });

  it.each(fixtureDefinitions.map((definition) => [definition.emailSuffix, definition] as const))(
    "authenticates the synthetic %s identity with a local Auth-issued JWT",
    async (emailSuffix, definition) => {
      const fixture = created.find(({ definition: candidate }) => candidate.emailSuffix === emailSuffix);
      expect(fixture?.definition.label).toBe(definition.label);
      const session = await authenticateFixture(fixture!);
      expect(session.id).toBe(fixture!.user.id);
      expect(session.role).toBe("authenticated");
      expect(session.aal).toBe("aal1");
      expect(session.appMetadata).not.toHaveProperty("role");
    },
  );
});
