import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  assertLoopbackEndpoint,
  assertOwnedWorkspace,
  createDisposableConfig,
  createIsolatedEnvironment,
  createOwnershipMarker,
  isLocalDockerEndpoint,
  parseCliEnv,
} from "../../scripts/test-supabase-config.mjs";

const configPath = resolve("supabase/config.jsonc");
const temporaryWorkspaces: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryWorkspaces.splice(0).map((path) => rm(path, { recursive: true, force: true })));
});

describe("disposable Supabase test configuration", () => {
  it("generates a distinct project and non-overlapping local test ports", async () => {
    const source = await readFile(configPath, "utf8");
    const runId = "12345678-1234-4234-8234-123456789abc";
    const generated = createDisposableConfig(source, runId);

    expect(generated.projectId).toBe("tt_test_123456789abc");
    expect(generated.projectId).not.toBe("transfertrack");
    expect(generated.config.db.migrations.enabled).toBe(true);
    expect(generated.config.project_id).toBe(generated.projectId);
    expect(new Set(Object.values(generated.ports)).size).toBe(Object.keys(generated.ports).length);
    expect(generated.config.api.port).not.toBe(54321);
    expect(generated.config.db.port).not.toBe(54322);
  });

  it("refuses an unexpected development project or malformed run id", async () => {
    const source = await readFile(configPath, "utf8");
    expect(() => createDisposableConfig(source.replace('"transfertrack"', '"production"'), randomUUID())).toThrow(/unexpected development/);
    expect(() => createDisposableConfig(source, "not-a-run-id")).toThrow(/run identifier/);
  });

  it("accepts only the configured loopback endpoint and port", () => {
    expect(assertLoopbackEndpoint("http://127.0.0.1:55123", 55_123, ["http:"]).hostname).toBe("127.0.0.1");
    expect(() => assertLoopbackEndpoint("https://project.supabase.co:55123", 55_123, ["https:"])).toThrow(/not loopback/);
    expect(() => assertLoopbackEndpoint("http://127.0.0.1:54321", 55_123, ["http:"])).toThrow(/unexpected port/);
    expect(() => assertLoopbackEndpoint("http://127.0.0.1.attacker.invalid:55123", 55_123, ["http:"])).toThrow(/not loopback/);
  });

  it("accepts local Docker sockets and rejects remote Docker engines", () => {
    expect(isLocalDockerEndpoint("npipe:////./pipe/docker_engine")).toBe(true);
    expect(isLocalDockerEndpoint("unix:///var/run/docker.sock")).toBe(true);
    expect(isLocalDockerEndpoint("tcp://127.0.0.1:2375")).toBe(true);
    expect(isLocalDockerEndpoint("tcp://docker.example.invalid:2375")).toBe(false);
    expect(isLocalDockerEndpoint("ssh://docker.example.invalid")).toBe(false);
  });

  it("parses local CLI environment output without writing it to disk", () => {
    expect(parseCliEnv('API_URL="http://127.0.0.1:55123"\nANON_KEY=local-anon-key\nSERVICE_ROLE_KEY=local-service-key\n'))
      .toEqual({ API_URL: "http://127.0.0.1:55123", ANON_KEY: "local-anon-key", SERVICE_ROLE_KEY: "local-service-key" });
  });

  it("removes inherited Supabase credentials while preserving Docker connection settings", () => {
    const env = createIsolatedEnvironment({
      SUPABASE_ACCESS_TOKEN: "hosted-token",
      SUPABASE_DB_URL: "postgresql://hosted",
      NEXT_PUBLIC_SUPABASE_URL: "https://production.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "hosted-service-key",
      DOCKER_HOST: "npipe:////./pipe/docker_engine",
      PATH: "path",
    }, "C:\\temp\\isolated-cli-home");

    expect(env.SUPABASE_ACCESS_TOKEN).toBeUndefined();
    expect(env.SUPABASE_DB_URL).toBeUndefined();
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBeUndefined();
    expect(env.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
    expect(env.DOCKER_HOST).toBe("npipe:////./pipe/docker_engine");
    expect(env.SUPABASE_HOME).toBe("C:\\temp\\isolated-cli-home");
  });

  it("requires the run marker, unique ID, and unchanged project config before cleanup", async () => {
    const runId = randomUUID();
    const workspace = join(tmpdir(), `transfertrack-m2-${runId}`);
    temporaryWorkspaces.push(workspace);
    const supabaseDirectory = join(workspace, "supabase");
    await mkdir(supabaseDirectory, { recursive: true });

    const source = await readFile(configPath, "utf8");
    const generated = createDisposableConfig(source, runId);
    await writeFile(join(supabaseDirectory, "config.json"), generated.text, "utf8");
    const marker = createOwnershipMarker({ runId, workspace, configText: generated.text, generated });
    await writeFile(join(workspace, ".transfertrack-test-owned.json"), JSON.stringify(marker), "utf8");

    await expect(assertOwnedWorkspace(workspace, runId)).resolves.toMatchObject({ marker: { projectId: generated.projectId } });
    await expect(assertOwnedWorkspace(workspace, randomUUID())).rejects.toThrow(/run identifier/);

    await writeFile(join(supabaseDirectory, "config.json"), `${generated.text} `, "utf8");
    await expect(assertOwnedWorkspace(workspace, runId)).rejects.toThrow(/configuration changed/);
  });
});
