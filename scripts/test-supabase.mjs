import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { constants } from "node:fs";
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertLoopbackEndpoint,
  assertOwnedWorkspace,
  createDisposableConfig,
  createIsolatedEnvironment,
  createOwnershipMarker,
  isLocalDockerEndpoint,
  parseCliEnv,
} from "./test-supabase-config.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cliEntry = join(projectRoot, "node_modules", "supabase", "dist", "supabase.js");
const vitestEntry = join(projectRoot, "node_modules", "vitest", "vitest.mjs");
const configSourcePath = join(projectRoot, "supabase", "config.jsonc");
const workspaceNamePrefix = "transfertrack-m2-";
const CAPTURE_LIMIT = 2 * 1024 * 1024;

let activeChild;
let interrupted = false;

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    interrupted = true;
    activeChild?.kill(signal);
  });
}

function runProcess(executable, args, options = {}) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(executable, args, {
      cwd: options.cwd ?? projectRoot,
      env: options.env ?? process.env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    activeChild = child;
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      if (stdout.length < CAPTURE_LIMIT) stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      if (stderr.length < CAPTURE_LIMIT) stderr += chunk.toString();
    });
    child.once("error", () => {
      activeChild = undefined;
      rejectRun(new Error("A required local test command could not be started."));
    });
    child.once("close", (code, signal) => {
      activeChild = undefined;
      resolveRun({ code: code ?? 1, signal, stdout, stderr });
    });
  });
}

function requireSuccess(result, operation) {
  if (result.code !== 0) {
    const diagnostic = safeDiagnostic(`${result.stderr}\n${result.stdout}`);
    throw new Error(`${operation} failed (exit ${result.code}).${diagnostic ? `\n${diagnostic}` : ""}`);
  }
}

function redactOutput(output) {
  return output
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED_JWT]")
    .replace(/sb-[^\s=]+=base64-[^\s;]+/g, "[REDACTED_COOKIE]")
    .replace(/(authorization\s*:\s*bearer\s+)\S+/gi, "$1[REDACTED]")
    .replace(/(service[_ -]?role(?:[_ -]?key)?|anon(?:[_ -]?key)?|jwt secret|access[_ -]?token|refresh[_ -]?token)(\s*[:=]\s*)\S+/gi, "$1$2[REDACTED]")
    .replace(/(postgres(?:ql)?:\/\/[^:\s/]+:)[^@\s]+@/gi, "$1[REDACTED]@")
    .replace(/(https?:\/\/[^\s"'<>]+\?)[^\s"'<>]*/g, "$1[REDACTED_QUERY]");
}

function safeDiagnostic(output) {
  return redactOutput(output).split(/\r?\n/)
    .filter((line) => /\b(error|failed|unable|cannot|denied|not found|unavailable|timed out|health|invalid|refused)\b/i.test(line))
    .slice(-8)
    .join("\n");
}

async function assertDockerEngine() {
  const docker = process.platform === "win32" ? "docker.exe" : "docker";
  let endpoint = process.env.DOCKER_HOST;
  if (process.env.DOCKER_CONTEXT || !endpoint) {
    const contextResult = await runProcess(docker, ["context", "show"]);
    requireSuccess(contextResult, "Docker context inspection");
    const context = process.env.DOCKER_CONTEXT || contextResult.stdout.trim();
    const endpointResult = await runProcess(docker, ["context", "inspect", context, "--format", "{{.Endpoints.docker.Host}}"]);
    requireSuccess(endpointResult, "Docker endpoint inspection");
    endpoint = endpointResult.stdout.trim();
  }
  if (!isLocalDockerEndpoint(endpoint)) throw new Error("Docker context is not a local engine endpoint; no test resources were created.");
  const result = await runProcess(docker, ["info", "--format", "{{.ServerVersion}}"]);
  if (result.code !== 0 || result.stdout.trim().length === 0) {
    throw new Error("Docker Engine is not accessible. No test workspace or Supabase resources were created.");
  }
}

async function portIsFree(port) {
  return await new Promise((resolvePort) => {
    const server = createServer();
    server.once("error", () => resolvePort(false));
    server.listen(port, "127.0.0.1", () => server.close(() => resolvePort(true)));
  });
}

async function verifyPortBlock(ports) {
  for (const [name, port] of Object.entries(ports)) {
    if (!(await portIsFree(port))) throw new Error(`Dedicated test port ${port} (${name}) is already in use; no test stack was started.`);
  }
}

async function copyRegularTree(source, destination) {
  await mkdir(destination, { recursive: true });
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const sourcePath = join(source, entry.name);
    const destinationPath = join(destination, entry.name);
    if (entry.isSymbolicLink()) throw new Error("Refusing to copy a symbolic link into the disposable test workspace.");
    if (entry.isDirectory()) await copyRegularTree(sourcePath, destinationPath);
    else if (entry.isFile()) await copyFile(sourcePath, destinationPath, constants.COPYFILE_EXCL);
  }
}

async function createWorkspace(runId, sourceConfigText) {
  const workspace = resolve(tmpdir(), `${workspaceNamePrefix}${runId}`);
  await mkdir(workspace, { recursive: false, mode: 0o700 });
  const supabaseDirectory = join(workspace, "supabase");
  await mkdir(supabaseDirectory);

  const generated = createDisposableConfig(sourceConfigText, runId);
  const configText = generated.text;
  const configPath = join(supabaseDirectory, "config.json");
  await writeFile(configPath, configText, { encoding: "utf8", flag: "wx", mode: 0o600 });
  await copyFile(join(projectRoot, "supabase", "seed.sql"), join(supabaseDirectory, "seed.sql"), constants.COPYFILE_EXCL);
  await copyRegularTree(join(projectRoot, "supabase", "migrations"), join(supabaseDirectory, "migrations"));
  const testsPath = join(projectRoot, "supabase", "tests");
  try {
    await lstat(testsPath);
    await copyRegularTree(testsPath, join(supabaseDirectory, "tests"));
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }

  const marker = createOwnershipMarker({ runId, workspace, configText, generated });
  await writeFile(join(workspace, ".transfertrack-test-owned.json"), `${JSON.stringify(marker, null, 2)}\n`, {
    encoding: "utf8",
    flag: "wx",
    mode: 0o600,
  });
  return { workspace, generated };
}

async function cli(args, workspace, env) {
  const result = await runProcess(process.execPath, [cliEntry, ...args, "--workdir", workspace], { env });
  return result;
}

function validateLocalStatus(values, config) {
  assertLoopbackEndpoint(values.API_URL, config.api.port, ["http:"]);
  assertLoopbackEndpoint(values.DB_URL, config.db.port, ["postgres:", "postgresql:"]);
  for (const key of ["ANON_KEY", "SERVICE_ROLE_KEY"]) {
    if (!values[key] || values[key].length < 20) throw new Error("Local Supabase status omitted a required test key.");
  }
  return {
    apiUrl: values.API_URL,
    dbUrl: values.DB_URL,
    anonKey: values.ANON_KEY,
    serviceRoleKey: values.SERVICE_ROLE_KEY,
  };
}

async function cleanup(workspace, runId, startAttempted, env) {
  const { marker } = await assertOwnedWorkspace(workspace, runId);
  if (startAttempted) {
    const stopResult = await cli(["stop", "--no-backup"], workspace, env);
    requireSuccess(stopResult, "Owned test stack cleanup");
  }

  const checked = await assertOwnedWorkspace(workspace, runId);
  if (checked.marker.projectId !== marker.projectId) throw new Error("Owned test project changed during cleanup; workspace is being preserved.");
  await rm(checked.workspace, { recursive: true, force: false });
}

async function main() {
  await assertDockerEngine();
  const sourceConfigText = await readFile(configSourcePath, "utf8");
  const runId = randomUUID();
  const generated = createDisposableConfig(sourceConfigText, runId);
  await verifyPortBlock({ ...generated.ports, "test app": generated.appPort });
  const { workspace } = await createWorkspace(runId, sourceConfigText);
  const cliHome = join(workspace, ".cli-home");
  await mkdir(cliHome);
  const isolatedEnv = createIsolatedEnvironment(process.env, cliHome);
  let startAttempted = false;
  let runError;

  try {
    process.stdout.write(`Prepared isolated local Supabase project ${generated.projectId}.\n`);
    const configResult = await cli(["config", "validate"], workspace, isolatedEnv);
    requireSuccess(configResult, "Disposable Supabase config validation");

    startAttempted = true;
    process.stdout.write("Starting the disposable Supabase stack.\n");
    const startResult = await cli(["start"], workspace, isolatedEnv);
    requireSuccess(startResult, "Disposable Supabase stack startup");

    process.stdout.write("Checking test-stack endpoints and resetting only its database.\n");
    const statusResult = await cli(["status", "--output", "env"], workspace, isolatedEnv);
    requireSuccess(statusResult, "Disposable Supabase status inspection");
    const localStatus = validateLocalStatus(parseCliEnv(statusResult.stdout), generated.config);

    const resetResult = await cli(["db", "reset"], workspace, isolatedEnv);
    requireSuccess(resetResult, "Disposable test database reset");

    const dbTestResult = await cli(["test", "db"], workspace, isolatedEnv);
    requireSuccess(dbTestResult, "pgTAP harness smoke test");

    process.stdout.write("Running local Auth fixture integration tests.\n");
    const integrationEnv = {
      ...isolatedEnv,
      TRANSFERTRACK_TEST_SUPABASE_URL: localStatus.apiUrl,
      TRANSFERTRACK_TEST_ANON_KEY: localStatus.anonKey,
      TRANSFERTRACK_TEST_SERVICE_ROLE_KEY: localStatus.serviceRoleKey,
      TRANSFERTRACK_TEST_DB_URL: localStatus.dbUrl,
      TRANSFERTRACK_TEST_MAILPIT_URL: `http://127.0.0.1:${generated.ports["local_smtp.port"]}`,
      TRANSFERTRACK_TEST_APP_URL: generated.appUrl,
      TRANSFERTRACK_TEST_APP_PORT: String(generated.appPort),
      TRANSFERTRACK_TEST_PROJECT_ID: generated.projectId,
    };
    const vitest = await runProcess(process.execPath, [vitestEntry, "run", "--config", join(projectRoot, "vitest.integration.config.mts")], {
      cwd: projectRoot,
      env: integrationEnv,
    });
    if (vitest.code !== 0) process.stderr.write(redactOutput(`${vitest.stdout}\n${vitest.stderr}`));
    requireSuccess(vitest, "Vitest local Auth fixture integration tests");
    process.stdout.write(`Local Supabase harness passed for disposable project ${generated.projectId}.\n`);
    if (vitest.stdout.trim()) process.stdout.write(vitest.stdout);
  } catch (error) {
    runError = error instanceof Error ? error.message : "M1.2 local test harness failed.";
  }

  let cleanupError;
  try {
    await cleanup(workspace, runId, startAttempted, isolatedEnv);
  } catch (error) {
    cleanupError = error instanceof Error ? error.message : "Owned test workspace cleanup failed.";
  }

  if (cleanupError) {
    process.stderr.write(`${cleanupError}\nDisposable workspace preserved for safe manual inspection: ${workspace}\n`);
    process.exitCode = 1;
  } else {
    process.stdout.write("Disposable Supabase test project resources and temporary workspace were removed after ownership verification.\n");
  }
  if (runError) {
    process.stderr.write(`${runError}\n`);
    process.exitCode = 1;
  }
  if (interrupted) process.exitCode = 130;
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : "M2 local test harness failed."}\n`);
  process.exitCode = 1;
});
