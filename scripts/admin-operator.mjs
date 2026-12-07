import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1"]);

const ADMIN_FACTOR_NAME = "TransferTrack administrator";

const DEFAULT_QR_FILE = join(tmpdir(), "transfertrack-admin-totp-enrollment.html");

// @supabase/supabase-js v2.120.0 (GoTrue v2.199.0) returns the TOTP enrollment
// fields as follows:
//   totp.qr_code -> a raw SVG document (NOT a data URL and NOT terminal-renderable)
//   totp.secret  -> the Base32 setup key (uppercase A-Z, 2-7, no padding)
//   totp.uri     -> the otpauth://totp/... provisioning URI
// The secret must be shown verbatim; it must never be re-encoded or truncated.

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable ${name}.`);
  return value;
}

function requiredEither(...names) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  throw new Error(`Missing required environment variable ${names.join(" or ")}.`);
}

function assertLocalUrl(name, value, protocols) {
  const parsed = new URL(value);
  if (!protocols.includes(parsed.protocol) || !LOOPBACK.has(parsed.hostname)) {
    throw new Error(`${name} must reference the local disposable stack.`);
  }
  return value;
}

function loadConfiguration() {
  const apiUrl = assertLocalUrl(
    "SUPABASE_URL",
    requiredEither("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL"),
    ["http:", "https:"],
  );
  const dbUrl = assertLocalUrl(
    "SUPABASE_DB_URL",
    required("SUPABASE_DB_URL"),
    ["postgres:", "postgresql:"],
  );
  const adminEmail = required("TRANSFERTRACK_ADMIN_EMAIL").toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
    throw new Error("TRANSFERTRACK_ADMIN_EMAIL must be a valid email address.");
  }
  return {
    apiUrl,
    dbUrl,
    anonKey: requiredEither("SUPABASE_ANON_KEY", "NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    serviceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
    adminEmail,
    adminUserId: process.env.TRANSFERTRACK_ADMIN_AUTH_USER_ID?.trim() || null,
    previousAdminUserId: process.env.TRANSFERTRACK_PREVIOUS_ADMIN_AUTH_USER_ID?.trim() || null,
  };
}

async function promptHidden(label) {
  if (!process.stdin.isTTY) {
    throw new Error("The operator bootstrap requires an interactive terminal.");
  }
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdout.write(label);
    let value = "";
    const cleanup = () => {
      stdin.setRawMode?.(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      stdout.write("\n");
    };
    const onData = (character) => {
      if (character === "\u0003") {
        cleanup();
        reject(new Error("Operator bootstrap cancelled."));
        return;
      }
      if (character === "\r" || character === "\n") {
        cleanup();
        resolve(value);
        return;
      }
      if (character === "\u007f" || character === "\b") {
        value = value.slice(0, -1);
        return;
      }
      if (character >= " ") value += character;
    };
    stdin.on("data", onData);
  });
}

async function findAuthUserByEmail(admin, email) {
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
    if (error) throw new Error("Unable to inspect local Auth users.");
    const matches = data.users.filter((user) => user.email?.toLowerCase() === email);
    if (matches.length > 1) throw new Error("Multiple local Auth users share the configured administrator email.");
    if (matches.length === 1) return matches[0];
    if (data.users.length < 100) return null;
  }
  throw new Error("Local Auth user listing exceeded the safety bound.");
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export function parseTotpEnrollment(totp) {
  if (!totp || typeof totp !== "object") {
    throw new Error("TOTP provisioning information is unavailable: the enrollment response did not include authenticator details.");
  }
  const secret = typeof totp.secret === "string" ? totp.secret : "";
  if (secret.length === 0) {
    throw new Error("TOTP provisioning information is unavailable: no manual setup key was returned.");
  }
  if (!/^[A-Za-z2-7]+$/.test(secret)) {
    throw new Error("TOTP provisioning information is malformed: the manual setup key is not valid Base32.");
  }
  const qrCode = nonEmptyString(totp.qr_code);
  const rawUri = nonEmptyString(totp.uri);
  const uri = rawUri && /^otpauth:\/\/totp\//i.test(rawUri) ? rawUri : null;
  if (!qrCode && !uri) {
    throw new Error("TOTP provisioning information is unavailable: neither a QR code nor a provisioning URI was returned.");
  }
  return { secret, qrCode, uri };
}

// GoTrue returns `totp.qr_code` as raw SVG markup (see svgo), not a data URL.
// Accept raw SVG, an existing data: URL, or a raw base64 SVG payload.
export function normalizeQrEmbed(qrCode) {
  if (typeof qrCode !== "string") return null;
  const value = qrCode.trim();
  if (value.length === 0) return null;
  if (/^data:image\//i.test(value)) return { kind: "data-url", value };
  if (/^<\?xml[\s>]/i.test(value) || /^<svg[\s>]/i.test(value)) return { kind: "svg-markup", value };
  const compact = value.replace(/\s+/g, "");
  if (compact.length >= 64 && /^[A-Za-z0-9+/=]+$/.test(compact)) {
    return { kind: "data-url", value: `data:image/svg+xml;base64,${compact}` };
  }
  return null;
}

export function sanitizeSvgMarkup(svg) {
  return svg
    .replace(/<\s*script\b[\s\S]*?<\s*\/\s*script\s*>/gi, "")
    .replace(/<\s*script\b[^>]*\/>/gi, "")
    .replace(/<\s*foreignObject\b[\s\S]*?<\s*\/\s*foreignObject\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "")
    .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "")
    .replace(/(href|xlink:href)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, "");
}

function escapeHtmlAttribute(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Returns a self-contained HTML document with the QR embedded, or null when no QR is available.
export function buildQrHtml(artifacts) {
  const embed = normalizeQrEmbed(artifacts.qrCode);
  if (!embed) return null;
  const figure = embed.kind === "svg-markup"
    ? sanitizeSvgMarkup(embed.value)
    : `<img alt="TOTP enrollment QR code" src="${escapeHtmlAttribute(embed.value)}">`;
  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<title>TransferTrack administrator TOTP enrollment</title>",
    "<style>",
    "  body { font-family: system-ui, sans-serif; margin: 2rem; background: #fff; color: #111; }",
    "  #qr { display: inline-block; padding: 16px; background: #fff; border: 1px solid #ddd; }",
    "  #qr svg, #qr img { display: block; width: 320px; height: 320px; image-rendering: pixelated; }",
    "</style>",
    "</head>",
    "<body>",
    "<h1>Scan with Google Authenticator</h1>",
    "<p>Account type: time-based (TOTP), 6-digit codes.</p>",
    "<p>This page contains a sensitive credential. Do not share or upload it.</p>",
    `<div id="qr">${figure}</div>`,
    "</body>",
    "</html>",
    "",
  ].join("\n");
}

export function formatEnrollmentGuidance(artifacts, qrFilePath) {
  const lines = [
    "",
    "Enroll the administrator authenticator (account type: time-based / TOTP):",
  ];
  const qrAvailable = Boolean(qrFilePath);
  if (qrAvailable) {
    lines.push(`  1. A scannable QR code was written locally to: ${qrFilePath}`);
    lines.push("     It was opened in your default browser; scan it with Google Authenticator.");
    lines.push("     It was generated on this machine and never uploaded anywhere.");
  } else {
    lines.push("  1. No QR code was available; use the setup key below.");
  }
  if (artifacts.uri && !qrAvailable) {
    lines.push(`  Provisioning URI (alternative): ${artifacts.uri}`);
  }
  lines.push("  Manual setup key (enter as the account key if you cannot scan):");
  lines.push(`    ${artifacts.secret}`);
  lines.push("");
  lines.push("  Sensitive credentials: treat the QR code, provisioning URI, and setup key as secrets.");
  lines.push("  Do not share or screenshot them. The temporary QR file is deleted after enrollment.");
  lines.push("");
  return lines.join("\n");
}

export function openLocalFile(filePath, { platform = process.platform, spawnImpl = spawn } = {}) {
  const command = platform === "win32" ? "cmd" : platform === "darwin" ? "open" : "xdg-open";
  const args = platform === "win32" ? ["/c", "start", "", filePath] : [filePath];
  try {
    const child = spawnImpl(command, args, { stdio: "ignore", detached: true });
    child.on?.("error", () => {});
    child.unref?.();
    return true;
  } catch {
    return false;
  }
}

export function createOperatorIo({
  qrFilePath = DEFAULT_QR_FILE,
  open = openLocalFile,
  write = (text) => process.stdout.write(text),
  promptCode = (label) => promptHidden(label),
} = {}) {
  let enrollmentFile = null;
  return {
    write,
    promptCode,
    presentEnrollment: async (artifacts) => {
      enrollmentFile = null;
      const html = buildQrHtml(artifacts);
      if (html) {
        await writeFile(qrFilePath, html, "utf8");
        enrollmentFile = qrFilePath;
        open(qrFilePath);
      }
      write(formatEnrollmentGuidance(artifacts, enrollmentFile));
    },
    cleanupEnrollment: async () => {
      if (!enrollmentFile) return;
      const target = enrollmentFile;
      enrollmentFile = null;
      try {
        await rm(target, { force: true });
      } catch {
        // Best-effort cleanup; a leftover temp file is not fatal.
      }
    },
  };
}

export async function ensureVerifiedMfa({ client, io }) {
  const factorsResult = await client.auth.mfa.listFactors();
  if (factorsResult.error) throw new Error("Unable to inspect administrator MFA factors.");
  const totpFactors = (factorsResult.data?.all ?? []).filter((factor) => factor.factor_type === "totp");
  const verified = totpFactors.find((factor) => factor.status === "verified");

  let factorId;
  if (verified) {
    factorId = verified.id;
    io.write("A verified administrator TOTP factor already exists; reusing it and enrolling no new factor.\n");
  } else {
    const unverified = totpFactors.filter((factor) => factor.status !== "verified");
    if (unverified.length > 0) {
      io.write(`Replacing ${unverified.length} unverified administrator TOTP factor(s) left by an earlier attempt.\n`);
    }
    for (const factor of unverified) {
      const { error } = await client.auth.mfa.unenroll({ factorId: factor.id });
      if (error) throw new Error("Unable to clear the previous unverified administrator TOTP factor.");
    }
    const enrolled = await client.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: ADMIN_FACTOR_NAME,
    });
    if (enrolled.error || !enrolled.data?.id) {
      throw new Error("TOTP enrollment failed.");
    }
    factorId = enrolled.data.id;
    await io.presentEnrollment(parseTotpEnrollment(enrolled.data.totp));
  }

  const challenge = await client.auth.mfa.challenge({ factorId });
  if (challenge.error || !challenge.data?.id) {
    throw new Error("MFA challenge creation failed.");
  }
  const code = await io.promptCode("Enter the current administrator six-digit authenticator code: ");
  const verifiedFactor = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.data.id,
    code,
  });
  if (verifiedFactor.error) {
    throw new Error("TOTP verification failed. Check that the authenticator code is current and correct.");
  }
  const assurance = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assurance.error || assurance.data?.currentLevel !== "aal2") {
    throw new Error("AAL2 verification failed; the session did not reach the required assurance level.");
  }
  await io.cleanupEnrollment?.();
  return factorId;
}

export async function insertAdminMapping(config, db, userId) {
  const requestId = randomUUID();
  await db.query("begin");
  try {
    await db.query("lock table private.user_access in access exclusive mode");
    const adminRows = await db.query(
      "select auth_user_id from private.user_access where role = 'admin' for update",
    );
    if (adminRows.rowCount === 1 && adminRows.rows[0].auth_user_id === userId) {
      await db.query("commit");
      return;
    }
    if (adminRows.rowCount > 0) {
      throw new Error("A different administrator is already mapped; refusing to add a second admin.");
    }
    const userRows = await db.query(
      "select id, email from auth.users where id = $1",
      [userId],
    );
    if (userRows.rowCount !== 1 || userRows.rows[0].email?.toLowerCase() !== config.adminEmail) {
      throw new Error("The configured administrator Auth identity could not be verified.");
    }
    await db.query(
      "insert into private.user_access(auth_user_id, role, recipient_profile_id) values($1, 'admin', null)",
      [userId],
    );
    await db.query(
      "insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id) values(null, 'auth_operation.admin_bootstrap', 'auth_operation', $1, 'Controlled administrator bootstrap', '{}', $2)",
      [userId, requestId],
    );
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

async function runBootstrap() {
  const config = loadConfiguration();
  const admin = createClient(config.apiUrl, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const userClient = createClient(config.apiUrl, config.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  let user = await findAuthUserByEmail(admin, config.adminEmail);
  let password;
  if (!user) {
    if (config.adminUserId) {
      throw new Error("No local Auth user exists for the configured administrator UUID.");
    }
    password = await promptHidden("Create the local administrator password: ");
    const created = await admin.auth.admin.createUser({
      email: config.adminEmail,
      password,
      email_confirm: true,
    });
    if (created.error || !created.data.user) throw new Error("Unable to create the local administrator Auth identity.");
    user = created.data.user;
    process.stdout.write(`Created administrator Auth UUID: ${user.id}\n`);
  } else if (config.adminUserId && config.adminUserId !== user.id) {
    throw new Error("Configured administrator UUID does not match the existing Auth identity.");
  }

  if (!password) password = await promptHidden("Enter the local administrator password: ");
  const signIn = await userClient.auth.signInWithPassword({
    email: config.adminEmail,
    password,
  });
  if (signIn.error || !signIn.data.user) throw new Error("Administrator password sign-in failed.");
  await ensureVerifiedMfa({ client: userClient, io: createOperatorIo() });

  const authUser = await admin.auth.admin.getUserById(user.id);
  if (authUser.error || authUser.data.user?.email?.toLowerCase() !== config.adminEmail) {
    throw new Error("Administrator identity verification failed.");
  }

  const db = new Client({ connectionString: config.dbUrl });
  await db.connect();
  try {
    await insertAdminMapping(config, db, user.id);
  } finally {
    await db.end();
  }
  process.stdout.write(
    `Administrator bootstrap complete. Set TRANSFERTRACK_ADMIN_AUTH_USER_ID=${user.id} and restart the application.\n`,
  );
}

async function runRotation() {
  const config = loadConfiguration();
  if (!config.adminUserId || !config.previousAdminUserId) {
    throw new Error("Rotation requires TRANSFERTRACK_ADMIN_AUTH_USER_ID and TRANSFERTRACK_PREVIOUS_ADMIN_AUTH_USER_ID.");
  }
  if (config.adminUserId === config.previousAdminUserId) {
    throw new Error("Rotation requires distinct previous and new administrator UUIDs.");
  }
  const admin = createClient(config.apiUrl, config.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const userClient = createClient(config.apiUrl, config.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const newUser = await admin.auth.admin.getUserById(config.adminUserId);
  if (newUser.error || newUser.data.user?.email?.toLowerCase() !== config.adminEmail) {
    throw new Error("New administrator identity does not match the configured email.");
  }
  const password = await promptHidden("Enter the new administrator password: ");
  const signIn = await userClient.auth.signInWithPassword({ email: config.adminEmail, password });
  if (signIn.error || !signIn.data.user) throw new Error("New administrator password sign-in failed.");
  await ensureVerifiedMfa({ client: userClient, io: createOperatorIo() });
  const db = new Client({ connectionString: config.dbUrl });
  await db.connect();
  const requestId = randomUUID();
  try {
    await db.query("begin");
    await db.query("lock table private.user_access in access exclusive mode");
    const oldMapping = await db.query(
      "select auth_user_id from private.user_access where role = 'admin' for update",
    );
    if (oldMapping.rowCount !== 1 || oldMapping.rows[0].auth_user_id !== config.previousAdminUserId) {
      throw new Error("Previous administrator mapping was not found.");
    }
    const factors = await db.query(
      "select status from auth.mfa_factors where user_id = $1 and factor_type = 'totp' and status = 'verified'",
      [config.adminUserId],
    );
    if (factors.rowCount !== 1) throw new Error("New administrator does not have a verified TOTP factor.");
    await db.query(
      "delete from private.user_access where role = 'admin' and auth_user_id = $1",
      [config.previousAdminUserId],
    );
    await db.query(
      "insert into private.user_access(auth_user_id, role, recipient_profile_id) values($1, 'admin', null)",
      [config.adminUserId],
    );
    await db.query(
      "insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id) values(null, 'auth_operation.admin_rotation_retired', 'auth_operation', $1, 'Administrator rotation retired', '{}', $2)",
      [config.previousAdminUserId, requestId],
    );
    await db.query(
      "insert into public.activity_logs(actor_auth_user_id, action, target_type, target_key, summary, changes, request_id) values(null, 'auth_operation.admin_rotation_granted', 'auth_operation', $1, 'Administrator rotation granted', '{}', $2)",
      [config.adminUserId, requestId],
    );
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  } finally {
    await db.end();
  }
  await admin.auth.admin.updateUserById(config.previousAdminUserId, { ban_duration: "876600h" });
  process.stdout.write(
    `Administrator rotation complete. Set TRANSFERTRACK_ADMIN_AUTH_USER_ID=${config.adminUserId} and restart the application.\n`,
  );
}

const isDirectRun = Boolean(process.argv[1]) && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectRun) {
  const command = process.argv[2];
  try {
    if (command === "bootstrap") await runBootstrap();
    else if (command === "rotate") await runRotation();
    else {
      process.stderr.write("Usage: node scripts/admin-operator.mjs <bootstrap|rotate>\n");
      process.exitCode = 2;
    }
  } catch (error) {
    process.stderr.write(`Administrator operator failed: ${error instanceof Error ? error.message : "unknown error"}\n`);
    process.exitCode = 1;
  }
}