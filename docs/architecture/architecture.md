# TransferTrack V1 Architecture

**Status:** Refined proposal; awaiting Phase 2 architecture approval
**Scope source:** Approved V1 product behavior. Product documents now carry corrected approval-status metadata; requirements are unchanged.

## Goals and boundaries

TransferTrack is a single-administrator, small-scale application that records reported transfers, not payment execution or settlement. The architecture keeps all financial data private, enforces recipient isolation in PostgreSQL as well as at the server boundary, and avoids cross-currency calculations. It uses the approved stack: Next.js App Router, TypeScript, Supabase Auth/PostgreSQL/Storage, Tailwind/shadcn, Recharts, React Hook Form/Zod, TanStack Table, Vitest, Playwright, GitHub, and Vercel. No new dependency is required by this design; a content validator may be needed for corrupt-file checks and is a decision for the attachment milestone.

## Component overview

```mermaid
flowchart LR
  Browser[Browser: server-rendered UI and forms] -->|HTTPS, secure session cookies| Next[Next.js App Router on Vercel]
  Next -->|user-scoped Supabase client| Auth[Supabase Auth]
  Next -->|session JWT; RLS enforced| DB[(Supabase PostgreSQL)]
  Next -->|authorized streamed upload/download; private service credential| Storage[(Private Supabase Storage bucket)]
  DB -->|RLS: role and ownership| DB
  GitHub[GitHub repository] -->|CI and reviewed deploy| Vercel[Vercel deployments]
  Vercel -->|environment-specific credentials| Supabase[Supabase project per environment]
```

The browser receives rendered data and submits forms; it never receives the service-role key, a Supabase access token for files, or a public/presigned attachment URL. Next.js server components load protected pages with a request-scoped Supabase client that carries the user's session in secure cookies. Server Actions handle same-origin mutations and Route Handlers handle CSV and attachment upload/download. Ordinary database requests use the user's JWT so PostgreSQL RLS remains active. Attachment bytes pass through authenticated, noncached Next.js routes and stream to/from the private Supabase bucket. A narrow server-only service-role client is reserved for Auth Admin and object upload/download/delete operations after the route has independently authorized the user; it must never be used for ordinary SQL reads/writes.

## Responsibilities and request path

1. Next.js middleware may refresh a Supabase session and redirect unauthenticated navigation. It is a UX boundary, not an authorization boundary.
2. Every protected server page/action/handler obtains the current authenticated user, then resolves the role/profile mapping from the database. It rejects unknown, mismatched, or inactive users. Admin operations require the single configured admin identity/role. Recipient queries remain scoped by RLS to the mapped profile.
3. Feature services validate input and invoke data-access functions using the user-scoped client. Database RLS is the final authority, including for direct PostgREST requests made with the user's token.
4. The database enforces constraints, update timestamps, and audit insertions. Triggers derive actor from the verified JWT (`auth.uid()`); audited mutation and event commit together.
5. For every attachment operation, Next.js first checks the user's session and then uses a user-scoped database query/RPC to authorize the transfer/attachment and active state. Only after that check does a server-only Storage client access the opaque object key. Download responses are streamed with `Cache-Control: private, no-store`; no object URL or storage credential reaches the browser. This avoids Supabase's authenticated REST CDN cache retaining access after RLS changes.

## Authentication and identity

Supabase Auth is selected from the approved stack for provider-managed email invitation/recovery. `private.user_access` maps each `auth.users.id` to exactly one role and, for recipients, one `recipient_profiles.id`; it is not exposed through PostgREST and has no API-role grants. The sole admin UUID is checked against `TRANSFERTRACK_ADMIN_AUTH_USER_ID` by Next.js; the protected DB row is the RLS authority for direct PostgREST requests. No client-controlled user metadata grants a role. Provisioning creates/audits the profile, records an invitation intent, calls Auth Admin, then maps the exact returned Auth UUID in a user-scoped DB operation. A provider-created but unmapped account cannot access application data. Retry reconciles by provider user ID/email under admin control; never trusts a client-supplied UUID.

Recipient deactivation updates the one profile status, bans sign-in using Auth Admin, and causes database helper checks and every subsequent protected request to reject the user. A session already issued may remain cryptographically valid until expiry, but it cannot pass a fresh DB/RLS status check; do not rely on token revocation propagation. Reactivation updates status and unbans the mapped Auth user. This dual action has failure-handling requirements detailed in security.md.

The app also checks profile status immediately after Auth succeeds, so a short delay before the provider ban cannot establish an application session for a deactivated recipient. Admin access additionally requires the Auth `aal2` claim; both Next.js and the database helper enforce it.

## Data and reporting

PostgreSQL is the source of truth for profiles, transfers, settings, attachment metadata, and audit history. SQL views or parameterized RPCs may centralize dashboard aggregates; they must use the caller's RLS context and cannot expose cross-currency totals. Search and filter predicates are applied in SQL before pagination. Counts and sums use the same filter definition as rows. Cairo calendar dates are accepted as date-only values; `transfer_date` remains PostgreSQL `date`. Timestamps are `timestamptz` in UTC and formatted as `Africa/Cairo` at presentation. CSV export runs on the server and uses the same validated filters/data-access function as the screen.

## Private storage

Use a private Supabase Storage bucket with opaque keys such as `transfers/<transfer-uuid>/<attachment-uuid>.<extension>`. A DB upload-intent transaction locks the transfer, enforces the five-file cap, inserts a pending metadata row, and audits actor. A Next.js Node Route Handler validates the admin session and streams one raw file body to Storage; Vercel's large request-body beta is required for the 10 MB cap. A server finalizer validates actual object content and marks metadata ready. Downloads pass through a route that rechecks current authorization then streams the private object, with no-store headers. Failed or abandoned intents stay inaccessible and are cleaned. On removal, DB tombstone+audit commits first; subsequent route requests deny access, and a server cleanup deletes bytes. See security.md for resource bounds and hosting fallback.

## Audit history

`activity_logs` stores append-only events, actor UUID, server/database timestamp, action, target, and concise field-change summary. Triggers derive the actor and insert events in the same transaction as database mutations; API roles cannot supply actor identity or update/delete logs. Provider calls (Auth Admin) are outside the database transaction and use intent/outcome events plus reconciliation. Logs omit secrets, file bytes, full notes, and unnecessary financial values.

## Deployment

GitHub is the source repository, code review, and CI system. Vercel hosts preview and production deployments; use separate Supabase projects and credentials for local/test, preview, and production. CI runs type/lint/unit checks and isolated database/RLS tests. A reviewed release applies a backward-compatible production migration first, deploys the application second, then runs smoke checks; destructive schema changes require an explicit approval and separate migration plan. Rollback normally restores the previous application deployment while leaving additive schema in place; schema rollback is a new forward migration unless a reviewed backup restore is necessary. Backups and restore drills must be configured and verified before production.

Use Vercel/Supabase monitoring for availability, server errors, database/storage usage, Auth abuse signals, and cleanup failures. Alerts must avoid including transfer contents or secrets. Vercel's default Function request limit is 4.5 MB, below the product's 10 MB file limit. As of November 2026, Vercel documents a public-beta 20 MiB body option requiring Node.js and 4 GB Performance memory; the raw-file route must verify this in preview before M6 acceptance. Vercel documents streamed responses can avoid the standard response payload limit, which also must be verified. If the upload beta or streamed download does not work on the selected plan/runtime, move the attachment routes to a host with verified authenticated 10 MB streaming before release; do not use direct cached REST downloads or weaken privacy. See [Vercel Function limits](https://vercel.com/docs/functions/limitations), [large request body guidance](https://vercel.com/docs/errors/function_payload_too_large), [20 MiB request-body changelog](https://vercel.com/changelog/vercel-functions-now-support-request-bodies-up-to-20mib), and [streaming response guidance](https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions).

Free-tier capability is not assumed: confirm current storage/bandwidth, database size/compute, project pausing, backup/PITR, Auth email quotas/delivery, function duration/streaming limits, logs retention, and support response terms. Recurring costs and operational limits require owner approval before production.

## Proposed application structure

```text
src/
  app/
    (auth)/sign-in/ page.tsx
    (admin)/admin/ dashboard, recipients, transfers, reports, settings, activity
    (recipient)/portal/ transfers, profile
    api/attachments/[id]/route.ts
    api/reports/transfers.csv/route.ts
    actions/ feature Server Actions (or colocated action files)
  components/          shared accessible UI and layout components
  features/
    recipients/        forms, schemas, types, client presentation
    transfers/         forms, filters, tables, dashboard presentation
    attachments/       upload controls and metadata presentation
    settings/          methods, categories, currencies
    activity/          admin audit views
  server/
    auth/               session and role gates
    services/           use-case orchestration and authorization
    data/               user-scoped Supabase queries and RPC calls
    storage/            private upload/download/delete adapters
    audit/              typed event creation helpers
    supabase/           server/browser client factories; service client isolated
  lib/                  date, CSV escaping, safe error mapping, shared utilities
  schemas/              Zod schemas shared only where safe
  types/                generated Supabase DB types and domain types
tests/
  unit/ integration/ database/ e2e/
  migrations/           versioned SQL migrations and seed data for non-prod
```

Route segments own layouts and page composition. Feature modules own domain-specific UI and validation. `server/services` orchestrates one use case and cannot bypass RLS; `server/data` contains simple query functions, not a generic repository framework. Zod parsing at the server boundary supplements (never replaces) database constraints. Keep the service-role client inaccessible from feature data access. Generated types are derived from migrations and committed only after schema creation during Phase 3.

## Operations patterns

- Use Server Actions for ordinary same-origin form mutations; use Route Handlers for attachment upload/download, upload finalization, removal cleanup, and downloadable CSV. File bytes stream through authenticated Next.js routes to/from private Supabase Storage only after session and user-scoped database/RLS authorization; browser roles have no Storage access.
- Fetch protected data in server components. Avoid client-side service-role access and avoid fetching sensitive records into broad client state.
- Validate form payloads with Zod on the server; repeat all integrity conditions in PostgreSQL. Treat browser file metadata as untrusted.
- Represent monetary input as a decimal string through form validation and data access; do not round through JavaScript floating-point arithmetic. PostgreSQL rejects scale/range mismatches for the selected currency.
- Convert database/storage/auth errors into safe user messages; log a correlation ID and sanitized event only. Never return whether an inaccessible foreign record exists.
- Use stable cursor pagination (e.g. `(transfer_date, id)`) where practical; enforce a bounded page size and deterministic order.
- Parameterize SQL; use trigram/full-text indexes only if observed scale/search requirements justify them. Initial small-scale text search can use escaped case-insensitive matching with suitable indexes.
- Apply one canonical validated filter object to rows, totals, count, dashboard queries, and CSV; recipient profile scope is injected server-side and also enforced by RLS.
- Calculate monthly boundaries using `Africa/Cairo`, then bind inclusive start/exclusive next-day date bounds to the `date` column. Do not turn date-only transfer dates into browser-local instants.
- Dashboard RPC/view results group by currency code for every amount. No query may sum across currencies.
- CSV is generated on the server with correct escaping, stable column names, UTF-8, and spreadsheet-formula neutralization for untrusted text cells.

## Environment variable names

Names only; no secret values belong in these documents:

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser/server build | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser/server build | Public anon key; RLS must protect all data |
| `SUPABASE_SERVICE_ROLE_KEY` | server runtime only | Narrow Auth Admin/storage operations; never `NEXT_PUBLIC_` |
| `TRANSFERTRACK_ADMIN_AUTH_USER_ID` | server runtime and deployment config | Immutable UUID of the single admin, cross-checked with `user_access` |
| `NEXT_PUBLIC_APP_URL` | build/runtime | Canonical origin for auth redirects; validate allowed hosts |
| `SUPABASE_DB_URL` | migration runner only | Direct/pooled migration connection, not Vercel browser/server runtime |

Use separate project URLs/keys for local, CI/test, preview, and production. Prefer local Supabase CLI for development and disposable/local test data; never run destructive tests against production. No real secrets should be committed or copied between environments.

## Explicit design assumptions

- Supabase is selected as both auth and private object storage because it is already the approved stack; provider features/quotas still require verification before launch.
- A single `TRANSFERTRACK_ADMIN_AUTH_USER_ID` is acceptable for V1's single-admin model. Rotating/changing the admin identity requires an audited operational procedure.
- Amount storage uses exact unrestricted `numeric` plus database range/precision checks rather than `numeric(20,4)`, which can round excess fractional digits before checks. The 0–4 minor-unit support and 16-digit whole-number bound need schema approval.
- Attachment upload/download use authenticated Next.js streaming routes and server-only Storage access after request-scoped session and user-JWT/RLS authorization. This preserves HttpOnly sessions and current visibility checks without exposing Storage credentials or URLs. It depends on verified hosting support for the 10 MB request and streamed response.
- Admin database mutations and ordinary SQL use the user's scoped JWT. Service-role use is limited to Auth Admin and exact private-object operations after explicit server authorization; it is never used for ordinary SQL reads/writes.

## V1 requirement coverage

| Approved capability | Architecture provision |
|---|---|
| Auth, one admin, recipient access/deactivation | Supabase Auth, `user_access`, profile active check, provider ban/unban plus DB/RLS checks (FR-001–005, FR-011–012) |
| Recipient profile privacy | Safe server DTO/view omits `internal_notes`; one mapped profile; server and RLS checks (FR-010–014) |
| Transfer fields, edits, archive/restore, audit | `transfers` schema, constraints, archive columns, DB audit insertion (FR-020–026) |
| Methods/categories/currencies and historical preservation | Lookup tables, FK plus label snapshots, disabled-state retention and currency precision (FR-030–034, FR-062) |
| Attachments and recipient visibility | Private bucket, metadata, hard limits, authorized streaming, visibility gate, removal tombstone (FR-040–042) |
| Search, dashboards, per-currency totals and CSV | Shared server filter definitions, scoped SQL/RLS aggregates, server CSV and currency grouping (FR-050–056) |
| Activity log | Append-only admin-only `activity_logs`, transaction-linked events (FR-060–063) |
| Cairo dates, responsive/loading/error states, low-cost hosting | Date-only schema and timezone rules; App Router states; deployment cost/limits gates (NFR-001–006) |
| Security and integrity | RLS, server role checks, DB constraints, private storage, generic denial, encrypted deployment and release tests (SEC-001–008, DIR-001–008) |

The product-facing UI behavior, including confirmation dialogs and clear empty/error states, is implemented in the roadmap; authorization and data guarantees remain server/database responsibilities.

## Unresolved before launch

Resolve the approval decisions listed in architecture-decisions.md: auth/storage provider confirmation, admin identity bootstrap/rotation, malware scanning and attachment retention, backup/restore objectives, deployment tier and quotas, and operational response ownership. These do not change the approved product behavior.
