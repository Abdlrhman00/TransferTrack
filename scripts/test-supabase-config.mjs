import { createHash } from "node:crypto";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { realpath, readFile, lstat } from "node:fs/promises";
import { parse } from "jsonc-parser";

const PORT_KEYS = new Set([
  "port",
  "shadow_port",
  "smtp_port",
  "pop3_port",
  "inspector_port",
  "vector_port",
]);

const PORT_OFFSETS = new Map([
  ["api.port", 1],
  ["db.port", 2],
  ["db.shadow_port", 0],
  ["db.pooler.port", 9],
  ["studio.port", 3],
  ["local_smtp.port", 4],
  ["local_smtp.smtp_port", 5],
  ["local_smtp.pop3_port", 6],
  ["analytics.port", 7],
  ["analytics.vector_port", 8],
  ["edge_runtime.inspector_port", 10],
]);

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]", "::1"]);

export function parseJsonc(text) {
  const errors = [];
  const value = parse(text, errors, { allowTrailingComma: true });
  if (errors.length > 0 || !value || typeof value !== "object") {
    throw new Error("Supabase configuration is invalid JSONC.");
  }
  return value;
}

function setByPath(value, dottedPath, nextValue) {
  const parts = dottedPath.split(".");
  const key = parts.pop();
  const parent = parts.reduce((current, part) => current?.[part], value);
  if (!parent || !(key in parent)) return false;
  parent[key] = nextValue;
  return true;
}

function collectPorts(value, prefix = "") {
  const ports = [];
  if (!value || typeof value !== "object") return ports;
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (PORT_KEYS.has(key) && Number.isInteger(child)) ports.push([path, child]);
    else if (child && typeof child === "object") ports.push(...collectPorts(child, path));
  }
  return ports;
}

function basePortForRun(runId) {
  const hash = createHash("sha256").update(runId).digest();
  const slot = hash.readUInt16BE(0) % 300;
  return 30_000 + slot * 16;
}

export function createDisposableConfig(sourceText, runId) {
  if (!/^[0-9a-f-]{36}$/i.test(runId)) throw new Error("Invalid test run identifier.");
  const config = parseJsonc(sourceText);
  if (config.project_id !== "transfertrack") {
    throw new Error("Refusing to copy an unexpected development Supabase project configuration.");
  }
  if (config.remotes && Object.keys(config.remotes).length > 0) {
    throw new Error("Refusing to use Supabase configuration with hosted remotes.");
  }

  const suffix = runId.replaceAll("-", "").slice(-12).toLowerCase();
  const projectId = `tt_test_${suffix}`;
  const basePort = basePortForRun(runId);
  config.project_id = projectId;

  for (const [path, offset] of PORT_OFFSETS) {
    if (!setByPath(config, path, basePort + offset)
      && !["local_smtp.smtp_port", "local_smtp.pop3_port", "analytics.vector_port"].includes(path)) {
      throw new Error(`Required local service port is missing from Supabase config: ${path}`);
    }
  }

  const appPort = basePort + 15;
  const appUrl = `http://127.0.0.1:${appPort}`;
  config.auth.site_url = appUrl;
  config.auth.additional_redirect_urls = [`${appUrl}/auth/callback`];
  // The disposable stack exercises many invite/recovery emails and sign-ins.
  // Development and hosted provider limits are not changed by these test-only overrides.
  config.auth.rate_limit.email_sent = 100;
  config.auth.rate_limit.sign_in_sign_ups = 1000;
  config.auth.rate_limit.token_verifications = 1000;

  const ports = collectPorts(config);
  const portNumbers = ports.map(([, port]) => port);
  if (new Set(portNumbers).size !== portNumbers.length) {
    throw new Error("Generated Supabase test service ports are not unique.");
  }
  if (portNumbers.some((port) => port < 1 || port > 65_535)) {
    throw new Error("Generated Supabase test service port is outside the valid range.");
  }

  return {
    config,
    projectId,
    basePort,
    appPort,
    appUrl,
    ports: Object.fromEntries(ports),
    text: `${JSON.stringify(config, null, 2)}\n`,
  };
}

export function assertLoopbackEndpoint(endpoint, expectedPort, protocols) {
  let parsed;
  try {
    parsed = new URL(endpoint);
  } catch {
    throw new Error("Supabase test endpoint is not a valid URL.");
  }
  if (!protocols.includes(parsed.protocol)) throw new Error("Supabase test endpoint uses an unexpected protocol.");
  if (!LOOPBACK_HOSTS.has(parsed.hostname)) throw new Error("Refusing a Supabase test endpoint that is not loopback.");
  if (Number(parsed.port) !== expectedPort) throw new Error("Supabase test endpoint uses an unexpected port.");
  return parsed;
}

export function isLocalDockerEndpoint(endpoint) {
  if (typeof endpoint !== "string") return false;
  if (/^npipe:\/\//i.test(endpoint)) return true;
  if (/^unix:\/\//i.test(endpoint)) return true;
  try {
    const parsed = new URL(endpoint);
    return parsed.protocol === "tcp:" && LOOPBACK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
}

export function parseCliEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([A-Z][A-Z0-9_]*)=(.*)$/);
    if (match) values[match[1]] = match[2].replace(/^"|"$/g, "");
  }
  return values;
}

export function createOwnershipMarker({ runId, workspace, configText, generated }) {
  return {
    version: 1,
    runId,
    projectId: generated.projectId,
    workspace: resolve(workspace),
    configSha256: createHash("sha256").update(configText).digest("hex"),
    ports: generated.ports,
    createdAt: new Date().toISOString(),
  };
}

export async function assertOwnedWorkspace(workspace, expectedRunId) {
  const absoluteWorkspace = resolve(workspace);
  const tempRoot = await realpath((await import("node:os")).tmpdir());
  const realWorkspace = await realpath(absoluteWorkspace);
  const relativeWorkspace = relative(tempRoot, realWorkspace);
  const pathIsWithinTemp = relativeWorkspace !== "" && !relativeWorkspace.startsWith(`..${sep}`) && relativeWorkspace !== ".." && !isAbsolute(relativeWorkspace);
  if (!pathIsWithinTemp || (process.platform === "win32" && relativeWorkspace.includes(":"))) {
    throw new Error("Refusing cleanup outside the system temporary directory.");
  }
  if (realWorkspace !== absoluteWorkspace) throw new Error("Refusing cleanup through a redirected workspace path.");

  const workspaceInfo = await lstat(absoluteWorkspace);
  if (workspaceInfo.isSymbolicLink()) throw new Error("Refusing cleanup of a symbolic-link workspace.");
  const markerPath = resolve(absoluteWorkspace, ".transfertrack-test-owned.json");
  const markerInfo = await lstat(markerPath);
  if (!markerInfo.isFile() || markerInfo.isSymbolicLink()) throw new Error("Test workspace ownership marker is invalid.");
  const marker = JSON.parse(await readFile(markerPath, "utf8"));
  if (marker.version !== 1 || marker.runId !== expectedRunId || marker.workspace !== absoluteWorkspace) {
    throw new Error("Test workspace run identifier does not match; refusing cleanup.");
  }
  if (absoluteWorkspace !== resolve(tempRoot, `transfertrack-m2-${expectedRunId}`)) {
    throw new Error("Test workspace path does not match its run identifier; refusing cleanup.");
  }

  const configPath = resolve(absoluteWorkspace, "supabase", "config.json");
  const configInfo = await lstat(configPath);
  if (!configInfo.isFile() || configInfo.isSymbolicLink()) throw new Error("Test project configuration file is invalid.");
  const configText = await readFile(configPath, "utf8");
  const digest = createHash("sha256").update(configText).digest("hex");
  if (digest !== marker.configSha256) throw new Error("Test project configuration changed; refusing resource cleanup.");
  const config = JSON.parse(configText);
  if (config.project_id !== marker.projectId || !config.project_id.startsWith(`tt_test_${expectedRunId.replaceAll("-", "").slice(-12)}`)) {
    throw new Error("Test project identifier does not match the owned run; refusing cleanup.");
  }
  if (JSON.stringify(Object.fromEntries(collectPorts(config))) !== JSON.stringify(marker.ports)) {
    throw new Error("Test project ports changed; refusing resource cleanup.");
  }
  if (config.remotes && Object.keys(config.remotes).length > 0) {
    throw new Error("Hosted remotes are present in the test config; refusing cleanup.");
  }

  return { marker, config, workspace: absoluteWorkspace, tempRoot };
}

export function createIsolatedEnvironment(baseEnv, cliHome) {
  const env = { ...baseEnv };
  for (const key of Object.keys(env)) {
    if (key.startsWith("SUPABASE_") || key.startsWith("NEXT_PUBLIC_SUPABASE_")) delete env[key];
  }
  for (const key of [
    "SUPABASE_DB_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "TRANSFERTRACK_ADMIN_AUTH_USER_ID",
    "NEXT_PUBLIC_APP_URL",
    "API_URL",
    "DB_URL",
    "ANON_KEY",
    "SERVICE_ROLE_KEY",
    "PUBLISHABLE_KEY",
    "SECRET_KEY",
    "JWT_SECRET",
  ]) delete env[key];
  env.SUPABASE_HOME = cliHome;
  env.SUPABASE_TELEMETRY_DISABLED = "1";
  env.SUPABASE_NO_UPDATE_NOTIFIER = "1";
  env.NODE_ENV = "test";
  return env;
}
