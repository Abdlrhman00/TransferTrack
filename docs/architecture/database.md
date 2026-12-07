# TransferTrack V1 Database Design

**Status:** Proposed schema; no database has been created.
PostgreSQL schema name: `public` for application data and exposed, narrowly scoped views/functions; a non-exposed `private` schema holds identity mapping. Supabase-managed `auth` and `storage` schemas remain provider-owned. Configure PostgREST to expose only intended API schemas; never expose `private`.

## Conventions

- UUID primary keys use `gen_random_uuid()` except identity keys that reference `auth.users(id)`.
- All created/updated instants use `timestamptz NOT NULL DEFAULT now()`; PostgreSQL stores instants in UTC. `transfer_date` is `date`, never a timestamp.
- Text uses bounded `text` with server validation; DB checks enforce essential invariants.
- Application roles receive no `DELETE` for retained business records. Foreign keys use `RESTRICT` unless stated otherwise.
- Every table with financial/private data has RLS enabled and forced where compatible with Supabase migrations. Service role bypasses RLS and must remain server-only.

## Tables

### `recipient_profiles`

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `id` | uuid | NOT NULL / `gen_random_uuid()` | PK |
| `name` | text | NOT NULL | `length(trim(name)) BETWEEN 1 AND 160` |
| `email` | text | NULL | Optional contact; normalized by app, not an identity key |
| `phone` | text | NULL | Optional contact |
| `internal_notes` | text | NULL | Admin-only; never selected into recipient DTO |
| `is_active` | boolean | NOT NULL / `true` | Single access status |
| `created_at` | timestamptz | NOT NULL / `now()` | |
| `updated_at` | timestamptz | NOT NULL / `now()` | DB update trigger |

Indexes: PK; optional normalized name/email search indexes based on measured need. No cascading deletion. Deactivation preserves the row and transfer history.

### `user_access`

Place this table in `private.user_access`, outside PostgREST's exposed schemas. Revoke all table privileges from `anon`, `authenticated`, and `service_role`; only the migration owner and narrowly scoped security-definer functions may read/write it. Grant `USAGE` on `private` and `EXECUTE` only on the two identity helper functions to `authenticated`, as required by RLS expressions; do not expose `private` via PostgREST, so these helpers are not API RPC endpoints. Revoke PUBLIC execution on every private function and do not grant API roles execution on private bootstrap/link internals. The table is deliberately not an RLS table: it is not API-addressable, and schema/table grants are its access control. Helpers read it without self-referential RLS, avoiding recursion by construction.

**M3 lifecycle RPC boundary.** Account provisioning, deactivation, reactivation, and reconciliation use narrow `public` `SECURITY DEFINER` wrappers that are intentionally callable by `authenticated` only. The M3 migration grants `EXECUTE` on those named wrappers to `authenticated` and revokes it from `anon`, `service_role`, and `PUBLIC`. Every wrapper derives the caller from `auth.uid()`, checks `private.is_admin()`, validates only the fixed lifecycle parameters it needs, and returns a fixed result. None can create or change an admin row, accept a client-supplied actor or role, modify transfer data, or grant recipient data access. Deactivation and reactivation follow the approved fail-closed active-profile rules. There are no direct table grants on `private.user_access` and no generic elevated query function. Bootstrap remains an operator-only procedure; service-role Auth Admin operations remain server-only and are never browser-callable.

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `auth_user_id` | uuid | NOT NULL | PK, FK `auth.users(id)` ON DELETE RESTRICT |
| `role` | text | NOT NULL | CHECK in (`admin`,`recipient`) |
| `recipient_profile_id` | uuid | NULL | UNIQUE FK `recipient_profiles(id)` ON DELETE RESTRICT |
| `created_at` | timestamptz | NOT NULL / `now()` | |
| `updated_at` | timestamptz | NOT NULL / `now()` | |

CHECK: `(role='admin' AND recipient_profile_id IS NULL) OR (role='recipient' AND recipient_profile_id IS NOT NULL)`. The configured admin UUID must be the sole admin row; a partial unique index on `(role) WHERE role='admin'` enforces at most one. Mapping is unique in both directions: each Auth user has one row; each recipient profile maps to at most one Auth user. Provisioned but unlinked profiles are valid. Deactivated recipients stay mapped.

### `transfer_methods`, `transfer_categories`

Both use the same shape and are separate tables to avoid an unneeded polymorphic category/method abstraction.

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `id` | uuid | NOT NULL / `gen_random_uuid()` | PK |
| `name` | text | NOT NULL | trimmed length 1–80; unique case-insensitive active-independent name (prevents duplicate labels) |
| `is_active` | boolean | NOT NULL / `true` | |
| `created_at` | timestamptz | NOT NULL / `now()` | |
| `updated_at` | timestamptz | NOT NULL / `now()` | |

Indexes: unique index on `lower(name)` for each table; active index. Seed methods Cash, Vodafone Cash, InstaPay, Bank transfer, Other; categories Support, Gift, Reimbursement, Personal, Other. Rename changes current list label, not historical snapshots in transfers. Deactivation never deletes a referenced value.

### `supported_currencies`

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `code` | char(3) | NOT NULL | PK; uppercase ISO-like code check `[A-Z]{3}` |
| `name` | text | NOT NULL | trimmed length 1–80 |
| `minor_units` | smallint | NOT NULL | CHECK 0–4; allowed precision for amounts |
| `is_active` | boolean | NOT NULL / `true` | |
| `is_default` | boolean | NOT NULL / `false` | unique partial index where true |
| `created_at` | timestamptz | NOT NULL / `now()` | |
| `updated_at` | timestamptz | NOT NULL / `now()` | |

Seed EGP (`minor_units=2`, active, default) and USD (`minor_units=2`, active). Disable instead of delete after use. Currency code is immutable once referenced; names may change without rewriting transfer currency codes. DB trigger/check rejects amounts whose fractional scale exceeds the selected currency's minor units.

### `transfers`

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `id` | uuid | NOT NULL / `gen_random_uuid()` | PK, stable identifier |
| `recipient_profile_id` | uuid | NOT NULL | FK `recipient_profiles(id)` RESTRICT |
| `title` | text | NOT NULL | trimmed length 1–240 |
| `amount` | numeric | NOT NULL | Exact numeric, no typmod rounding; CHECK `amount > 0 AND amount < 10000000000000000`; currency precision trigger |
| `currency_code` | char(3) | NOT NULL | FK `supported_currencies(code)` RESTRICT; active required on insert/change |
| `transfer_date` | date | NOT NULL | Cairo calendar date as entered |
| `method_id` | uuid | NOT NULL | FK `transfer_methods(id)` RESTRICT |
| `method_name_snapshot` | text | NOT NULL | label shown for this transfer; immutable by list rename |
| `category_id` | uuid | NOT NULL | FK `transfer_categories(id)` RESTRICT |
| `category_name_snapshot` | text | NOT NULL | historical label snapshot |
| `notes` | text | NULL | Transfer-associated note; recipient-readable with their own transfer (the product explicitly hides recipient profile `internal_notes`, not transfer notes) |
| `reference_number` | text | NULL | |
| `created_by` | uuid | NOT NULL | FK `auth.users(id)` RESTRICT |
| `created_at` | timestamptz | NOT NULL / `now()` | |
| `updated_at` | timestamptz | NOT NULL / `now()` | Trigger-maintained |
| `archived_at` | timestamptz | NULL | NULL means active |
| `archived_by` | uuid | NULL | FK `auth.users(id)` RESTRICT |
| `archive_reason` | text | NULL | Optional; cleared on restore or retained as last archive reason; proposed retained |

Checks: archive metadata consistency: active rows have `archived_at IS NULL AND archived_by IS NULL`; archived rows have both non-NULL. No payment status and no permanent delete. Indexes: `(recipient_profile_id, transfer_date DESC, id)`; `(transfer_date DESC, id)`; partial active-list `(transfer_date DESC,id) WHERE archived_at IS NULL`; `(currency_code, transfer_date)`; `(method_id,transfer_date)`; `(category_id,transfer_date)`; `(recipient_profile_id, archived_at, transfer_date)`; optional trigram/text search indexes only after benchmark. `created_by` is the admin at creation; edits are represented in audit, not an extra `modified_by` field.

New/changed method and category IDs must reference active rows; existing records keep FK and snapshots when values are later deactivated/renamed. Explicitly changing a transfer's method/category refreshes that row's snapshot to the selected current label. Archive/restore is an update; FK constraints preserve audit/attachment references.

### `transfer_attachments`

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `id` | uuid | NOT NULL / `gen_random_uuid()` | PK |
| `transfer_id` | uuid | NOT NULL | FK `transfers(id)` RESTRICT |
| `object_key` | text | NOT NULL | UNIQUE; bucket-relative generated UUID key, no user filename |
| `original_filename` | text | NOT NULL | Sanitized display name, not path; bounded length |
| `mime_type` | text | NULL until ready | When ready, CHECK allowlist `application/pdf`, `image/jpeg`, `image/png` |
| `size_bytes` | bigint | NULL until ready | When ready, CHECK 1 through 10,000,000 (10 MB interpreted in decimal bytes) |
| `recipient_visible` | boolean | NOT NULL / `false` | Per-file visibility |
| `created_by` | uuid | NOT NULL | FK `auth.users(id)` RESTRICT |
| `created_at` | timestamptz | NOT NULL / `now()` | |
| `upload_state` | text | NOT NULL / `pending` | CHECK in (`pending`,`ready`,`failed`) |
| `removed_at` | timestamptz | NULL | Immediate application revocation marker |
| `removed_by` | uuid | NULL | FK `auth.users(id)` RESTRICT |

Checks: removed timestamp/actor are both null or both non-null; `ready` requires non-null MIME/size; only `ready` rows can be read/downloaded; recipients can read only ready, nonremoved, visible attachments joined to their own active, nonarchived transfer. Index `(transfer_id, created_at)` and `(transfer_id) WHERE removed_at IS NULL AND upload_state IN ('pending','ready')`. A begin-upload RPC locks the parent transfer row and enforces at most five pending+ready nonremoved rows; failed pending uploads are marked failed and cease counting. Keep removed metadata as tombstone for audit; delete object bytes only after metadata has been marked removed. Storage bucket is separate and private.

### `activity_logs`

| Column | Type | Null/default | Constraints/indexes |
|---|---|---|---|
| `id` | bigint identity | NOT NULL | PK, monotonic sequence (not a timestamp) |
| `actor_auth_user_id` | uuid | NULL | FK `auth.users(id)` RESTRICT; NULL only for explicitly defined system/provider events |
| `action` | text | NOT NULL | CHECK/enum allowlist, e.g. recipient.updated, transfer.archived |
| `target_type` | text | NOT NULL | allowlist |
| `target_key` | text | NULL | UUID text or currency code; nullable for global event |
| `occurred_at` | timestamptz | NOT NULL / `clock_timestamp()` | Database UTC instant |
| `summary` | text | NOT NULL | Concise allowlisted field names/status description; no secrets or file contents |
| `changes` | jsonb | NOT NULL / `'{}'` | Optional allowlisted before/after field names and safe values; never raw row dump |
| `request_id` | uuid | NULL | Correlation only; not a credential |

Indexes `(occurred_at DESC,id DESC)`, `(actor_auth_user_id,occurred_at DESC)`, `(action,occurred_at DESC)`, `(target_type,target_key,occurred_at DESC)`, plus unique partial `(request_id,action) WHERE request_id IS NOT NULL` for idempotent operation outcomes. Append-only: no application UPDATE/DELETE grant; trigger rejects UPDATE/DELETE; only narrow DB-owned audit insertion functions and mutation triggers insert. Retention policy requires approval/ops decision; no automatic expiry in V1.

## Relationships and integrity rules

```mermaid
erDiagram
  AUTH_USERS ||--o| USER_ACCESS : maps
  RECIPIENT_PROFILES ||--o| USER_ACCESS : linked_to
  RECIPIENT_PROFILES ||--o{ TRANSFERS : receives
  TRANSFER_METHODS ||--o{ TRANSFERS : categorized_by
  TRANSFER_CATEGORIES ||--o{ TRANSFERS : classified_as
  SUPPORTED_CURRENCIES ||--o{ TRANSFERS : denominates
  TRANSFERS ||--o{ TRANSFER_ATTACHMENTS : includes
  AUTH_USERS ||--o{ TRANSFERS : creates
  AUTH_USERS ||--o{ ACTIVITY_LOGS : acts
```

`numeric(20,4)` is not used for direct user writes because PostgreSQL applies typmod scale rounding before a table check can inspect the original value. Instead store exact unrestricted `numeric` input with a check for positive values and the chosen maximum whole-number magnitude (16 digits, matching the prior precision envelope), then use a BEFORE trigger to read `supported_currencies.minor_units` and reject unless `amount = trunc(amount, minor_units)` and scale is at most four. Trigger rejects NaN/infinities by requiring the positive bounded comparison to succeed. It does not round. Currency code changes validate the submitted amount against the new code and never convert it; the edit form must require an explicit amount re-entry/confirmation when code changes. For existing disabled currency rows, amount-only edits remain possible; selecting a disabled code for a new transfer or changing to it is rejected. Currency changes run through a transaction that preserves exactly one active default.

Every audited business write is a transaction with a database trigger/function-generated event. Triggers derive `actor_auth_user_id` from `auth.uid()` and overwrite/ignore actor values submitted in row payloads; reject audited application mutations when no authenticated actor is available. Revoke direct activity-log insertion from API roles. For privileged server-only attachment finalization, the service-role-only function does not accept an actor UUID from the request: it derives the actor from the persisted, admin-authorized upload intent (`created_by`), verifies pending state/object key/idempotency, then updates metadata and inserts the event in one transaction. The server route independently verifies the current admin session before calling it; the function cannot be executed by `anon` or `authenticated`. Removal and visibility changes are committed first through the admin's user-JWT/RLS mutation path, which records the actor; subsequent object deletion is cleanup of that recorded removal, not a second unaudited business mutation. Auth-provider operations cannot be in a PostgreSQL transaction: write an intent event with operation/request UUID under the admin user's JWT, perform Auth Admin, then write success/failure by a user-scoped RPC that derives actor from `auth.uid()`; a reconciliation job reports intents without outcomes. This makes partial provider outcomes visible rather than silently losing their trail. Currency setting changes must preserve exactly one active default; EGP cannot be inferred from “first row”.

## Historical behavior

- Archive is soft state (`archived_at` plus actor/reason); restoration clears active state while retaining prior archive information in the audit log. No hard delete action exists for transfers.
- Method/category FK plus name snapshot preserve historical association and display when current labels change.
- Disabled currencies remain rows and are still valid for existing transfers. Currency codes cannot be repurposed.
- Recipient deactivation changes `is_active`, keeps auth mapping/history, and denies future recipient reads.
- Attachment removal first marks a tombstone, which blocks the application download path, then deletes object bytes; retry/cleanup handles failures.
- Transfer dates are `date`; created/updated/audit times are UTC instants (`timestamptz`) formatted for Cairo in the application.

## RLS policy matrix

Database admin verification is through a tightly scoped `SECURITY DEFINER` helper that checks the caller's protected `private.user_access` admin row. Bootstrap is the only way to create that admin row; recipient linking functions cannot create or modify admins. Next.js also cross-checks the row against `TRANSFERTRACK_ADMIN_AUTH_USER_ID`; mismatch fails closed. SQL policies use the private mapping row as the canonical DB fact because SQL cannot read a Vercel environment variable. Recipient identity is resolved from `auth.uid()` and active profile status. All recipient record policies constrain `recipient_profile_id = private.current_recipient_profile_id()`; the helper returns NULL for non-recipients/inactive profiles.

| Table | Admin | Recipient | Anonymous |
|---|---|---|---|
| `recipient_profiles` | SELECT/INSERT/UPDATE; no DELETE | SELECT own row through safe projection only; no writes | none |
| `private.user_access` | not directly addressable; admin lifecycle operations only through the listed narrow public RPC wrappers | no access; identity resolved via limited helper only | none |
| `transfers` | SELECT/INSERT/UPDATE; no DELETE | SELECT rows where recipient ID equals own profile; no writes |
| `transfer_methods` / `transfer_categories` | SELECT/INSERT/UPDATE; no DELETE | no direct table access; historical labels read from own transfer snapshots |
| `supported_currencies` | SELECT/INSERT/UPDATE; no DELETE | no direct table access; own `currency_code` is stored on each transfer |
| `transfer_attachments` | Admin SELECT of safe columns (hidden metadata via narrow RPC); pending creation, finalization, removal and visibility changes only through audited functions; no direct INSERT/UPDATE/DELETE | SELECT only ready, nonremoved, visible attachments on own active nonarchived transfer; no writes |
| `activity_logs` | SELECT; INSERT only via DB function/trigger; no UPDATE/DELETE | no access |

**Capability vs. privilege.** The “Admin” column above lists authorized business capabilities, not unrestricted direct table/column privileges. Because Supabase maps both admins and recipients to the single `authenticated` role, admin-only fields (for example `recipient_profiles.internal_notes`, `email`, `phone`, `is_active`; `transfers.recipient_profile_id`, `archived_at`, archive metadata, `created_by`; and `transfer_attachments.object_key`, `created_by`, `removed_by`) are never granted to `authenticated` directly; they are returned only by narrow server-authorized RPCs or approved server-side data access (see “Safe projections and PostgREST grants”). Admin writes to `recipient_profiles`, `transfers`, and the lookup tables run through the user-scoped JWT/RLS path; `transfer_attachments` mutations run only through audited `SECURITY DEFINER` functions, with no direct `INSERT`/`UPDATE`/`DELETE` for API roles. This section is the single source of truth for M4–M6 and takes precedence over any terse restatement elsewhere.

Selected storage flow: a private bucket with no client Storage grants/policies. Every upload and download goes through a Next.js Route Handler. The handler first authenticates the session and uses the user's DB JWT/RLS to authorize the operation; only then it accesses the exact DB-generated object key with a server-only service-role credential. Upload intent serializes the count limit and records the admin actor; server streams bytes into the private bucket; finalization marks ready and writes audit atomically. Download handler checks ready/not-removed/owner/visibility/active/nonarchived state, then streams the private object to the response with no-store headers. Removal tombstone+audit commits before storage deletion, so the app route denies all new requests even if object cleanup fails. Service-role key is never exposed to browser and never used for ordinary SQL reads/writes. Avoid the authenticated REST download API because Supabase's CDN/browser cache may continue serving a response after authorization changes. Do not issue any signed download URL or make the bucket public.

Vercel's default function request payload cap is 4.5 MB, so upload depends on its documented 20 MiB public beta on Node.js with the required 4 GB Performance memory setting. Use a raw one-file request body, not multipart, and verify the exact Next.js Route Handler works in preview. Downloads use a true streamed response; verify 10 MB under the selected runtime. If either gate fails, deploy the attachment routes on a host with verified authenticated 10 MB upload/download streaming. Do not switch to public URLs or cached client Storage requests.

## Safe projections and PostgREST grants

RLS filters rows, not columns. For recipient reads, use `public.recipient_profile_self`, a read-only view declared with `WITH (security_invoker = true)` on PostgreSQL 15+. Its safe default projection is `id` and `name`; `email` and `phone` are excluded until their recipient visibility is confirmed for the profile UI. Base `recipient_profiles` RLS restricts the row to the active profile mapped from `auth.uid()`. Revoke broad table-level SELECT from API roles and grant only safe underlying columns plus SELECT on the view. Recipients cannot select `internal_notes`, `is_active`, or other admin-only columns through the base table or the view. Admin detail including `internal_notes` uses a narrow RPC that checks `private.is_admin()` and returns a fixed field list; never expose a generic arbitrary-profile RPC.

For transfer history, prefer `public.recipient_transfer_history` with `security_invoker=true`, selecting only `id`, title, amount, currency code, transfer date, method/category snapshots, notes, reference, and safe timestamps. The base policy admits only active, nonarchived transfers linked to `private.current_recipient_profile_id()`. Revoke table-level SELECT and grant only the view plus the underlying column privileges required to evaluate it; keep `created_by`, recipient IDs other than the caller's association, archive metadata/reason, and other admin-only fields out of recipient grants. Admin full-record access uses admin-scoped data access/RPC. Prefer projections without joins; joined views inherit every underlying table's grants/RLS requirements. Do not return internal profile notes in a transfer projection.

Lookup tables are admin-only. Recipients need no lookup-table access: method/category labels are stored as transfer snapshots and currency code is stored on each transfer. Filter choices can derive from that recipient's own transfer history. This avoids policies that expose unrelated inactive/admin-managed values.

`security_invoker` requires PostgreSQL 15 or later. Confirm the Supabase database version before view migration; fail migration if unsupported rather than silently falling back to an owner-rights view. PostgreSQL documents that a default view uses owner permissions/RLS, while `security_invoker=true` uses the caller's permissions and policies ([PostgreSQL CREATE VIEW](https://www.postgresql.org/docs/15/sql-createview.html)); Supabase recommends invoker views and a fixed empty `search_path` for definer functions ([Supabase RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security)).

## Query/reporting rules

Active transfer filters add `archived_at IS NULL` by default. Admin archive mode is explicit. Recipient requests never accept a recipient ID as scope; scope is derived from auth mapping in RLS. Totals are grouped by `currency_code`; amount sums never drop that dimension. Dashboard series group by Cairo-derived date bucket and currency. Pagination has deterministic ordering. CSV filters are identical to on-screen filters and RLS applies before export.

## Migration order

1. Extensions/helpers and `private.user_access`, then `recipient_profiles` and safe projections/grants.
2. Currency/method/category lookup tables and seeds.
3. Transfers, indexes, constraints, timestamp/precision/history triggers.
4. Attachments metadata and private bucket/policies.
5. Activity table, append-only protection, audit functions/triggers.
6. RLS helpers/policies and deny-by-default Storage object policies for `anon`/`authenticated`; server-only service-role object access is authorized in Next.js routes. Add focused database/RLS tests alongside each migration and a full role-matrix gate before feature work.

Schema changes are additive migrations where possible; no destructive migration without explicit approval. See implementation-plan.md for tests and rollout.
