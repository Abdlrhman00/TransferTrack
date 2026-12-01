# TransferTrack V1 Implementation Plan

**Status:** Proposed roadmap, pending architecture approval. Phase 3 implementation has not started.

Milestones are sequential; each must be reviewed and its acceptance criteria met before the next begins. Do not weaken security to meet a milestone. The roadmap includes P0 V1 scope and P1 operationally feasible enhancements only where noted; P2 remains out of scope.

## M0 — Approve architecture and schema-bound decisions

- **Goal:** Approve the security model and settle choices that affect the first schema/API contracts.
- **Dependencies:** Phase 2 review.
- **Scope:** Approve Supabase Auth/Postgres/Storage, private non-exposed identity schema, role/RLS helper model, safe-view/base-column grant strategy, authorized streaming attachment routes, and currency precision/range (0–4 minor units; 16 integer digits).
- **Deliverables:** Approved architecture/security design and schema assumptions. Actual projects, secrets, and admin identity are not created here.
- **Acceptance:** Auth and DB authority are unambiguous for direct PostgREST; safe projections cannot expose internal notes; attachment routes use server authorization without public/signed download URLs; requirements remain unchanged.
- **Tests/evidence:** Threat-model and design review; no deployed-service tier or backup decision is a prerequisite for local development.

## M1 — Repository and environment foundation

- **Goal:** Establish reproducible, separated local/CI/preview/production environments.
- **Dependencies:** M0 architecture approval. Local-only development can proceed without selecting a paid production plan.
- **Scope:** Next.js/TypeScript shell, lint/typecheck/unit-test scripts, local Supabase Auth/Postgres/Storage, GitHub CI, test environment isolation, secret handling. Defer production Vercel/Supabase project provisioning until release planning.
- **Deliverables:** Minimal app shell, config validation, local Supabase config, migration workflow, CI checks, environment docs, role-test fixture strategy.
- **Acceptance:** No secret committed/client-exposed; CI and local use isolated nonproduction data; migrations are the sole schema source of truth.
- **Tests:** Config/unit smoke and CI checks; scaffold DB/RLS integration suite now, then add each policy/function test with its M2 migration rather than deferring security tests.

## M2 — Database schema, RLS, and audit foundation

- **Goal:** Enforce data integrity and access at the database boundary before feature development.
- **Dependencies:** M1; M0-approved schema/API/security choices.
- **Scope:** Incremental migrations for private identity mapping, profiles/lookups/transfers/attachment intent metadata/audit, helper functions, constraints, indexes, triggers, RLS and column grants; local/test starter data. Configure the private bucket and deny client-role object access; exercise server-mediated object authorization and streaming in M6.
- **Deliverables:** Versioned migrations, generated DB types, RLS test fixtures/harness, migration recovery notes.
- **Acceptance:** Anonymous/unmapped users denied; recipient scope derives only from Auth UUID and active mapping; private identity table not API-exposed; profile view is invoker-secure; no recipient writes/column leaks; admin checks secure; append-only audit events are atomic; no hard-delete transfer path.
- **Tests:** Implement alongside migrations: DB constraints, role matrix for each table/view/function, cross-recipient direct API reads/writes, inactive status, function ACL/search_path/owner, archive/history, exact currency scale (no rounding), audit actor spoofing/immutability. Do not proceed to M3 until the foundational RLS suite passes locally.

## M3 — Authentication, account provisioning, and session gates

- **Goal:** Deliver secure sign-in, recovery, admin identity, and recipient access lifecycle.
- **Dependencies:** M2 and passing foundational RLS tests. Supabase local Auth is used for integration; no production auth users are needed.
- **Scope:** Supabase SSR session integration, controlled single-admin bootstrap procedure (local/test identities only), invite-intent/provider/mapping/outcome flow, recipient map, deactivation/reactivation and Auth Admin ban coordination, generic errors, sign-out.
- **Deliverables:** Auth routes, server-side authorization gates, provisioning service, operational bootstrap/rotation runbook.
- **Acceptance:** Unauthenticated requests denied; only configured admin may administer; recipient mapped exactly once; deactivated recipient is blocked on next request even with existing token; recovery provider-based; no plaintext password handling.
- **Tests:** Admin/recipient/unmapped login, invite association, exact provider UUID linking, duplicate mapping, account recovery redirect, deactivation with active session, every provider/database partial failure and retry/reconciliation, direct PostgREST role escalation.

## M4 — Recipient and settings management

- **Goal:** Provide recipient profile and method/category/currency administration with audited historical behavior.
- **Dependencies:** M3.
- **Scope:** Admin CRUD (no hard deletes), recipient safe profile view, activation, lookup management, initial EGP/USD and starter method/category seed migration.
- **Deliverables:** Responsive forms/lists/detail pages; audit history; safe DTOs.
- **Acceptance:** Internal notes never enter recipient response; optional email/phone remain excluded until their visibility is resolved; inactive values unavailable for new records but historical labels remain; currency disable retains old records; only one default currency; all changes audited.
- **Tests:** Validation, RLS, snapshot behavior on rename, deactivated values, audit actor/summary, recipient field exposure.

## M5 — Transfer lifecycle and recipient read-only views

- **Goal:** Record, inspect, edit, archive, restore transfers and provide recipient-isolated history.
- **Dependencies:** M4.
- **Scope:** Create/edit/detail/list, archive confirmation/reason, restore, concurrency conflict handling if feasible (P1 DIR-008), recipient own-profile and transfer views.
- **Deliverables:** Transfer workflows, shared filter schemas, date/Cairo utilities, loading/empty/error states.
- **Acceptance:** Required constraints enforced in DB/server; dates stay `date`; UTC instants rendered in Cairo; no payment status; archived excluded by default and restorable; recipient cannot mutate or access another record; each change audited.
- **Tests:** Create/edit integrity, stale update conflict, archive/default inclusion, restore, cross-recipient identifier denial, currency precision and historical lookup snapshots.

## M6 — Private attachment workflows

- **Goal:** Upload, view, authorize, remove, and clean up private proof.
- **Dependencies:** M5. Select a corrupt-file validator before implementing this milestone. In preview, verify Vercel's Node/4 GB 20 MiB request beta and 10 MB streamed responses; this is a release architecture gate for attachments, not a blocker for M1–M5. Confirm Supabase private bucket cap is configured to 10 MB.
- **Scope:** Private bucket, pending upload intents, authenticated Next.js upload/download routes, bounded server streaming/validation, service-role-only Storage access, removal tombstones, compensating cleanup and orphan detection.
- **Deliverables:** Upload/download/finalization/removal routes, private bucket with no browser access, lifecycle runbook and monitoring.
- **Acceptance:** Only PDF/JPG/JPEG/PNG <= 10 MB (10,000,000 bytes); max five pending+ready nonremoved per transfer; new files hidden; downloads require current ownership/visibility/active checks; no object URL reaches browser; removal blocks new requests immediately; failed upload has no visible broken metadata; upload/remove/visibility audited; no full-file buffering or cache.
- **Tests:** 10 MB request/stream behavior, spoofed MIME/extension, corrupt/empty/oversize, count race/sixth file, unauthorized admin/recipient, other recipient ID, hidden/removed, inactive/archived transfer, cache headers, orphan cleanup, object-delete/finalization failure, concurrent upload resource bounds.

## M7 — Search, dashboards, reports, and CSV

- **Goal:** Provide filtered record discovery and accurate per-currency summaries/export.
- **Dependencies:** M5 (and M6 only for attachment counts/display).
- **Scope:** Admin/recipient filters, text search, pagination, totals/count, dashboard period metrics and timeline, recipient distinct count, CSV.
- **Deliverables:** Query/data-access functions or scoped aggregate RPCs, dashboard/report UI, downloadable CSV.
- **Acceptance:** Filter parity across rows/count/sums/CSV; Cairo calendar boundaries; archives excluded by default; currency grouping preserved everywhere; recipient aggregates cannot escape ownership; no conversion or mixed-currency total.
- **Tests:** Filter combinations, boundary dates, amount constraints, archive toggle, dashboard parity, CSV escaping/formula neutralization, recipient aggregate isolation, pagination determinism.

## M8 — Audit review and operational hardening

- **Goal:** Complete admin audit review and prepare operational readiness.
- **Dependencies:** M4–M7.
- **Scope:** Chronological admin log; practical P1 filters; sanitized operational logs; rate limiting; backup/restore procedures; monitoring/alerting; security review.
- **Deliverables:** Activity UI; incident/recovery runbooks; production checklist; performance baseline.
- **Acceptance:** All specified event types queryable and protected from app-user modification; no sensitive secrets/file contents in audit or logs; recovery process rehearsed; quotas and limits documented; P0 accessibility/responsive/error states addressed.
- **Tests:** Audit completeness, append-only policy, unauthorized access, error/log review, restore drill, abuse-rate tests, browser accessibility/responsive checks.

## M9 — End-to-end acceptance and production readiness

- **Goal:** Verify approved V1 across full workflows and deploy only after approval.
- **Dependencies:** M8; production operational choices settled; explicit deployment approval is still required before actual deployment.
- **Scope:** E2E flows and regression/security review; production environment provisioning, backup/recovery drill, migration and release rehearsal.
- **Deliverables:** Test evidence, release notes, schema backup/rollback plan, operator handoff.
- **Acceptance:** All P0 acceptance criteria and security release gates pass; production project isolated; selected tiers meet verified limits; malware/validation and retention rules documented; backup restore and recovery plan rehearsed; no unresolved high-risk issue; separate explicit approval to deploy.
- **Tests:** Playwright admin and recipient workflows; all security critical cases; production smoke checks that do not expose data; backup restore verification.

## Critical test gates before deployment

1. Recipient A cannot learn recipient B's record existence or data through any list, detail, search, count, aggregate, dashboard, CSV, or attachment path.
2. Deactivation denies the next protected request, including an already authenticated session; reactivation restores only the mapped recipient scope.
3. Recipient cannot mutate profile, transfer, settings, visibility, or audit data by invoking actions/routes directly.
4. Hidden and removed attachments are inaccessible; removal immediately denies new application requests; storage is private.
5. Amount precision, positive amount, date-only behavior, active lookup validation, history snapshots, archive/restore, and no hard delete hold at DB level.
6. Audit events are transactional and immutable to app roles; do not contain secrets or file contents.
7. Dashboard, reports, and CSV use equivalent filters and always separate currencies.
8. Recovery, backup restore, upload limits, provider quotas, and production monitoring are verified.
