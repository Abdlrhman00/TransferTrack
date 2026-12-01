# TransferTrack Architecture Decisions

**Status:** Refined decisions for owner review. No decision below changes product requirements.

## ADR-001 — Supabase Auth, PostgreSQL, and Storage

- **Decision proposed:** Use Supabase for identity, relational database, and private object storage because it is the approved core stack.
- **Alternatives:** Separate auth provider/object store; self-hosted Postgres/storage.
- **Trade-offs:** Integrated identity/JWT/RLS/storage keeps operations small and lets Postgres enforce ownership. Provider quotas, Auth Admin behavior, storage limits, backups, and plan pricing must be checked; service-role operations increase impact of credential compromise.
- **Approval required:** No separate provider-family approval is needed to start local development because Supabase Auth/PostgreSQL/Storage are specified in the approved stack. Owner approval of this architecture still covers the integration design; production tier/quotas are a pre-production decision.

## ADR-002 — Database-enforced roles and one configured admin identity

- **Decision proposed:** `private.user_access` (outside exposed PostgREST schemas, API grants revoked) maps Auth UUID to admin/recipient; a single immutable deployment UUID identifies admin and must match the sole DB admin row. The DB row is the canonical direct-PostgREST RLS fact; Next.js also compares it to its environment UUID and fails closed on mismatch. Admin RLS/helper checks additionally require Auth `aal2` after verified MFA. Never trust email or user metadata.
- **Alternatives:** Admin role only in JWT metadata; admin table lookup alone; multiple admins/permissions.
- **Trade-offs:** Private mapping prevents direct reads/writes and avoids self-referential RLS. Bootstrap and identity rotation are operationally sensitive and need both environment and row synchronization.
- **Approval required:** Approve the bootstrap/rotation procedure and mandatory admin MFA as part of Phase 2. The actual UUID and operator are selected before production, not before local development. Supabase documents the JWT `aal` claim for MFA enforcement in RLS ([MFA guide](https://supabase.com/docs/guides/auth/auth-mfa)).

## ADR-003 — Security-definer helpers for RLS role lookup

- **Decision proposed:** Small `SECURITY DEFINER` helpers read the non-exposed private mapping, return only admin boolean/current active recipient UUID, and do not depend on RLS over the identity table. Other definer functions have a dedicated non-login owner, minimal object grants, `search_path=''`, schema-qualified references, no dynamic SQL, revoked PUBLIC execution, and internal role checks.
- **Alternatives:** JWT custom claims; public mapping table with self-referential policy; duplicate role columns; disable RLS on business data.
- **Trade-offs:** Private schema/grants avoid role-table recursion and claims staleness. Admin-only data projections and upload finalization remain privileged surfaces that need explicit function ACL and direct API tests.
- **Approval required:** Review SQL owner/grant strategy during migration review; no product approval needed for standard secure implementation unless it broadens privilege.

## ADR-004 — Private storage behind authorized streaming routes

- **Decision proposed:** Keep Supabase Storage private and inaccessible to browser roles. Every upload/download goes through Next.js routes: authenticate and authorize via session + user-scoped DB/RLS, then use server-only service-role Storage access for the DB-generated object key. Uploads use pending intents and finalization; downloads stream with `private, no-store`; removal tombstones metadata before deleting bytes. No signed/public download URLs.
- **Alternatives:** Browser direct authenticated Storage REST/S3; signed download URLs; public URLs; Vercel Blob/other storage provider.
- **Trade-offs:** A server route preserves HttpOnly session handling, checks current DB visibility on every download, and avoids Supabase REST CDN stale-access behavior. Vercel's default 4.5 MB request cap cannot accept 10 MB uploads; the proposed route depends on the 20 MiB Node/4 GB Performance public beta. Streamed responses are documented as an option for larger downloads. Both must be proven in preview. Supabase documents the Authenticated REST CDN cache risk and that signed URLs don't recheck policies after creation, so neither is suitable for immediate revocation.
- **Approval required:** Approve this private route architecture now. Before M6 acceptance, prove Vercel upload-beta and download streaming limits with 10 MB files. If unavailable, select a dedicated streaming host or reconsider deployment hosting; do not weaken revocation/privacy. No new dependency is needed for this choice.

## ADR-005 — Snapshot method/category labels on transfers

- **Decision proposed:** Keep FK associations and copy the selected label to `method_name_snapshot` and `category_name_snapshot` at transfer creation or explicit transfer edit. Lookup renames never rewrite snapshots.
- **Alternatives:** Historical rename tables; display live label only; duplicate entire lookup record per rename.
- **Trade-offs:** Small denormalization directly preserves specified historical display without complex version tables. Snapshot values must be updated only on explicit reassignment and kept aligned by the transfer write function.
- **Approval required:** None if this behavior matches product; confirm during schema review.

## ADR-006 — Currency precision and immutable codes

- **Decision proposed:** Use exact unrestricted `numeric` with positive/finite/range constraints and a BEFORE trigger that rejects (never rounds) values beyond `supported_currencies.minor_units`; support 0–4 decimal places and cap whole digits at 16. Currency code remains FK; used currencies are disabled rather than deleted or repurposed.
- **Alternatives:** Integer minor units; separate amount columns per currency; unconstrained decimal.
- **Trade-offs:** Unrestricted exact numeric preserves the caller's submitted scale so the trigger can reject extra precision instead of silently rounding as a numeric typmod can. The trigger needs tests; changing currency requires explicit amount re-entry and never converts. No conversions/totals across currencies.
- **Approval required:** Approve 0–4 minor units and 16 integer-digit ceiling before M2 schema migration; product names EGP/USD and says extensible without specifying precision/magnitude bounds.

## ADR-007 — Append-only audit log in the same transaction

- **Decision proposed:** Insert concise events via DB-owned triggers/functions with the business mutation, deny application update/delete, and expose read only to admin.
- **Alternatives:** Application-only logging after mutation; external log service as sole audit trail; full before/after row snapshots.
- **Trade-offs:** Same transaction prevents missing events on committed writes and avoids sensitive raw-row dumps. DB owner/project owner compromise can still alter data; operational backups/restricted owner access mitigate but do not make logs cryptographically immutable.
- **Approval required:** Set audit retention/backup policy before production; no log expiry is specified by product.

## ADR-008 — Cairo date semantics

- **Decision proposed:** Store transfer date as SQL `date`, timestamps as `timestamptz`; compute date-range boundaries in `Africa/Cairo` and render instants in Cairo.
- **Alternatives:** Store transfer date as UTC midnight timestamp; use browser timezone.
- **Trade-offs:** Date-only storage avoids shifting transfer dates; calendar computations must use named IANA timezone consistently. Automated test coverage required around month/day boundaries.
- **Approval required:** None; this directly implements the product timezone requirement.

## ADR-009 — Environment isolation and migration workflow

- **Decision proposed:** Separate local/test, preview, and production Supabase projects/credentials; use reviewed additive SQL migrations; deploy schema before code that requires it; maintain restore-ready backups.
- **Alternatives:** One shared project; dashboard-only production schema edits; deploy code and schema simultaneously without compatibility phase.
- **Trade-offs:** Project separation and ordered migrations cost setup but prevent test/preview exposure of production financial data and enable safer rollback. Free tiers may sleep, cap bandwidth/storage/backups, or omit point-in-time recovery; verify current plan details before commitment.
- **Approval required:** Select production tiers and approve recurring budget/retention/recovery targets.

## Owner decisions by required timing

### Before implementation (Phase 3 M0/M2)

1. Approve this architecture, including the private identity-map/RLS model, invoker projections + safe column grants, admin-only profile RPC, private streamed attachment routes, and mandatory admin MFA (AAL2).
2. Approve the currency precision/range constraint (0–4 minor units; 16 whole-number digits) before the first schema migration.
3. Approve the controlled admin bootstrap and identity-rotation procedure. The actual UUID and operator can wait until production setup.

### Before attachment implementation (M6)

1. Verify Vercel's 20 MiB Node request-body beta and streamed 10 MB responses in preview; confirm the selected tier/runtime and Supabase bucket cap support the route.
2. Select how to reject corrupt files and whether malware scanning is included. If a new parser/scanner dependency or external processor is chosen, explain its value, data handling, and cost before adding it.
3. Confirm validator resource bounds and decide pending/orphan cleanup grace period.

### Before production (M9)

1. Choose Vercel and Supabase tiers after checking current quota, Auth email delivery, storage/bandwidth, database, backup, logging, and availability limits; approve recurring cost.
2. Select actual admin identity, operator, MFA/recovery, and rotation runbook.
3. Decide attachment retention and backup deletion behavior; backup frequency, recovery point/time objectives, and restore-drill owner.
4. Decide audit retention and how provider-auth events are represented.
5. Set expected-volume and response-time targets, alert ownership, and incident contacts.

### Safe to defer during foundation work

- Production tier pricing and exact resource targets (resolve before production; local/CI can proceed).
- Backup schedule/restore ownership and retention periods (resolve before production; do not block schema/auth work).
- Whether to use an external malware scanner (resolve by M6/production depending on validator design).
- Actual admin UUID and production account rotation (resolve during production setup).
- Whether recipient profile display includes optional email/phone; default safe projection exposes only the name until resolved before M4.

The private attachment route design avoids adding a storage-client dependency. If a separate streaming host is chosen, its minimal client/integration dependency and data-handling implications require a short ADR update before M6.

These approvals are architecture/operations choices; none authorizes changes to recipient isolation, private attachment access, currency behavior, or other approved product requirements.
