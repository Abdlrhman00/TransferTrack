# Local Supabase Development

This repository uses the official Supabase CLI to run isolated local Auth, PostgreSQL, and Storage services. Local development requires Docker Desktop with its engine running. No hosted Supabase project or credentials are needed for this setup.

## Prerequisites

- Node.js 22 (or a compatible supported LTS release) and npm.
- Docker Desktop installed and running. Confirm with `docker info`.
- Install project tooling with `npm install`; the Supabase CLI is locked as a project development dependency, invoked through npm scripts.

The repository was prepared with Node.js 22.18.0, npm 10.9.3, Supabase CLI 3.5.0, and Docker CLI 28.5.1. The owner subsequently confirmed that Docker and the local Supabase services start and stop successfully.

## Initialize and validate

The version-controlled `supabase/config.jsonc` is created with `supabase init`. Database migration files belong in `supabase/migrations/`; `supabase/seed.sql` is an empty seed-file scaffold for the non-production starter data planned with M2. Neither contains business schema or data yet.

From the repository root:

```powershell
npm run supabase:version
npm run supabase:config:validate
```

## Start, inspect, and stop

Start Docker Desktop first, then run:

```powershell
npm run supabase:start
npm run supabase:status
npm run supabase:stop
```

The default local endpoints are:

| Service | Local endpoint |
| --- | --- |
| Supabase API (Auth, REST, Storage) | `http://127.0.0.1:54321` |
| PostgreSQL | `127.0.0.1:54322` |
| Supabase Studio | `http://127.0.0.1:54323` |
| Mailpit email inbox | `http://127.0.0.1:54324` |
| GraphQL | `http://127.0.0.1:54321/graphql/v1` |

Use `npm run supabase:status` to inspect the actual URLs and CLI-generated local anon and service-role keys. Locally captured emails are viewed in Mailpit; they are not delivered to real recipients.

## Environment values and secrets

Copy `.env.example` to `.env.local` when application integration begins. Fill `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` with values shown by local CLI status. `SUPABASE_DB_URL` is for migration tooling only. Keep `SUPABASE_SERVICE_ROLE_KEY` server-only; never prefix it with `NEXT_PUBLIC_`, import it into browser code, or expose it in logs. Do not put hosted credentials in local files. The existing ignore rules exclude `.env*` files while allowing the placeholder-only `.env.example` to be tracked.

Do not redirect CLI status output containing keys into a tracked file. Keep real local values in ignored `.env.local`, and never commit them.

## Resetting the local database

Once migrations are introduced, `npm run supabase:db:reset` recreates the **local** database and applies local migrations and seed data. It discards local database changes. Supabase CLI 3.5.0 resets local by default; this project has no linked hosted project, and the CLI has no `--local` flag. Do not add `--remote` or otherwise target a hosted database.

## Automated test environment

Run unit tests with `npm test`. Run the database/Auth harness with `npm run test:supabase`. The harness first checks Docker, then creates a temporary copy of the Supabase config, migrations, seed file, and pgTAP tests under the operating system temp directory. Each run gets a unique `tt_test_…` project ID and a dedicated port block; it never runs reset against the development config or copies Supabase link metadata. It strips inherited Supabase credentials, uses a temporary CLI home, and rejects non-loopback API/database endpoints.

The runner creates and authenticates synthetic local Auth users for an admin label, two active-recipient labels, a deactivated-recipient label, and an unmapped label. These are fixture labels only: they do not grant application roles or create profile mappings. The deactivated profile and recipient/record authorization checks require M2 tables and policies; Auth ban and full session lifecycle coverage belong to M3. Per-run passwords and the local service key remain in process memory. The pgTAP smoke test simulates `aal1` and `aal2` JWT claims at the database boundary; it does not perform Auth MFA enrollment or verification.

After tests, the runner verifies the run ID, ownership marker, config digest, project ID, and port map before issuing `supabase stop --no-backup`; it verifies ownership again before removing the temporary workspace. It never uses `supabase stop --all`. If ownership or cleanup cannot be established, it stops and preserves the workspace for manual inspection. The CI workflow uses this same local-only runner on an isolated GitHub-hosted runner and requires no hosted Supabase secrets.

## Current limitations

- The app does not yet create Supabase clients or use these environment variables.
- There are no business tables, schema migrations, RLS policies, helper functions, triggers, auth workflows, or application features in this checkpoint.
- The seed file contains no data; M2 will add only approved local/test starter data alongside its schema work.
- The current pgTAP test covers only claim/role harness mechanics; TransferTrack RLS, deactivation, and attachment authorization assertions await their schema and server routes in M2/M3/M6.
- No hosted project is linked or required.
