# Administrator bootstrap and rotation runbook

This runbook is the controlled operator procedure for the TransferTrack M3 single-administrator identity. It is local/test only. Production or hosted execution requires a separate approved change; do not copy hosted credentials into this repository.

## Bootstrap

1. Start the local Supabase stack and read the generated local values:

```powershell
npm run supabase:start
npm run supabase:status
```

2. Set the local operator environment. The API URL, anon key, service-role key, and DB URL are local disposable values only:

```powershell
$env:SUPABASE_URL = "http://127.0.0.1:54321"
$env:SUPABASE_ANON_KEY = "<local anon key>"
$env:SUPABASE_SERVICE_ROLE_KEY = "<local service-role key>"
$env:SUPABASE_DB_URL = "<local postgres URL>"
$env:TRANSFERTRACK_ADMIN_EMAIL = "admin@example.test"
$env:TRANSFERTRACK_ADMIN_AUTH_USER_ID = ""
```

The script accepts `SUPABASE_URL`/`SUPABASE_ANON_KEY` or the matching `NEXT_PUBLIC_` local values. The runtime application itself requires only the public URL/key names shown in `.env.example`.

3. Run the interactive bootstrap:

```powershell
npm run admin:bootstrap
```

The script must be run from a local terminal. It:
- rejects non-loopback Supabase and database URLs;
- creates the local Auth user if needed, or verifies the existing configured user;
- signs in with the local password without logging or persisting it;
- enrolls a TOTP factor if no verified TOTP factor exists: it writes a self-contained HTML file to the OS temp directory that embeds the QR image (the Supabase SVG is inlined so the browser always renders it), opens it in the default browser, prints the manual setup key once, and verifies the six-digit code, then deletes the temp file. An existing verified TOTP factor is reused rather than replaced; an unverified factor left by an earlier attempt is replaced. The raw SDK SVG is never printed to the terminal (a terminal cannot render it).
- verifies the exact configured Auth UUID and email;
- inserts the sole `private.user_access` admin row and an audit record through the PostgreSQL operator connection;
- prints the Auth UUID to set as `TRANSFERTRACK_ADMIN_AUTH_USER_ID`.

4. Set the printed UUID in the application environment and restart the application. The runtime must be configured with the same UUID:

```powershell
$env:TRANSFERTRACK_ADMIN_AUTH_USER_ID = "<printed UUID>"
npm run build
npm run start
```

5. Verify the administrator can sign in only after MFA:

- Sign in with the admin email/password. The first response must require MFA.
- Submit the current six-digit TOTP code.
- The protected `/admin/access` page must load only after AAL2.
- AAL1, wrong password, and non-admin users must be denied.

6. Revoke bootstrap capability after verification:

- close the operator terminal;
- remove the local service-role key, DB URL, and operator password from the shell environment;
- do not add the service-role credential to browser-visible or `NEXT_PUBLIC_` variables;
- the database contains only the single admin mapping; no browser-callable bootstrap endpoint exists.

## Rotation

Rotation requires two distinct Auth identities and a verified TOTP factor on the new identity. Do not delete the old Auth user until the new administrator has been verified.

1. Create the new local Auth user in Supabase Studio with a confirmed email and password.
2. Set the new identity and retain the previous identity:

```powershell
$env:TRANSFERTRACK_ADMIN_EMAIL = "new-admin@example.test"
$env:TRANSFERTRACK_ADMIN_AUTH_USER_ID = "<new UUID>"
$env:TRANSFERTRACK_PREVIOUS_ADMIN_AUTH_USER_ID = "<old UUID>"
```

3. Run the interactive rotation:

```powershell
npm run admin:rotate
```

The script signs in as the new administrator, enrolls or verifies TOTP, then in one database transaction:
- locks the admin mapping table;
- verifies the previous admin mapping and the new identity;
- removes the old admin mapping before inserting the new one;
- writes correlated termination/grant audit records with the same request ID.

It then bans the previous Auth identity through the Auth Admin API. If the transaction fails, the old mapping is restored and the old administrator retains access. If the process is interrupted after the DB commit but before the Auth ban, the old identity has no application mapping and cannot pass protected gates.

4. Restart the application with the new `TRANSFERTRACK_ADMIN_AUTH_USER_ID`, sign in with MFA, and verify protected admin access.
5. Remove the old operator credentials and the previous UUID from the environment. Do not reuse the old TOTP factor.

## Verification queries

Use these only through the local operator connection. Do not expose them to the browser.

```sql
select ua.auth_user_id, ua.role, rp.email, rp.is_active
from private.user_access ua
left join public.recipient_profiles rp on rp.id = ua.recipient_profile_id
where ua.role = 'admin';

select id, email, email_confirmed_at from auth.users where id = '<admin UUID>';
select status, factor_type, friendly_name from auth.mfa_factors where user_id = '<admin UUID>';
```

The first query must return exactly one admin row. The MFA query must include a verified `totp` factor before protected admin access is accepted.

## Notes

- The script never stores passwords, TOTP secrets, or provider credentials in the repository.
- During enrollment the script writes a QR-code HTML file to the OS temp directory (`transfertrack-admin-totp-enrollment.html`) and opens it in the default browser. The page embeds the QR image from the Supabase-provided SVG and contains the provisioning URI, so it is a sensitive credential; the script deletes it automatically after successful verification. It is generated locally and never uploaded.
- The application itself has no admin-creation route or browser-callable bootstrap function.
- The M3 tests use disposable local Supabase projects and never a hosted project.
- Production Auth email delivery, rate limits, and redirect allowlists are provider configuration tasks and must be reviewed before any deployment.
- Configure hosting/access logs to omit or redact query strings for `/auth/callback`; the application does not log callback codes, tokens, invitation links, or recovery links.