# TransferTrack Project State

**Updated:** 2026-12-02
**Phase:** 2 — Architecture and Security Design  
**Status:** Phase 2 approved and documentation committed; Phase 3 is the next phase. No application implementation started.

## Current state

- Repository inspection found `AGENTS.md`, four product documents, and task directory; no existing application source, architecture docs, development status doc, or task tracking files were present.
- Product behavior is approved; only stale product status labels were corrected. No requirement text or behavior was changed.
- Refined documents define invoker-secure recipient projections, private identity mapping, single-admin MFA/RLS, admin-only lookup access, exact currency precision checks, actor provenance, failure-safe recipient provisioning, and private streamed attachment routes.
- The roadmap distinguishes decisions needed before schema work, attachment implementation, and production. M1–M5 no longer wait for production-tier, backup, or retention decisions.
- No database or Supabase project was created. No dependencies or application code were added; no tests were executed and no deployment occurred.

## Phase 2 review gates

- Owner approval of the design decisions listed under “Before implementation” in `docs/development/decisions/architecture-decisions.md`.
- Before M6, verify Vercel's upload beta/streaming behavior and choose file validation/corruption inspection; before production, settle tier/quotas, actual admin identity, malware policy, retention, backups/recovery, and audit retention.
- Phase 3 has not started. Begin only after explicit Phase 2 approval; proceed milestone by milestone.

## Risks

- A private streaming route preserves HttpOnly sessions and current authorization checks, but Vercel's default 4.5 MB upload cap is below the product limit. The documented 20 MiB beta and streamed download must be verified in preview; otherwise attachment routes need a verified streaming host.
- File-content validation must reject corrupt inputs; select a validator/scanner approach and bound its memory/time before M6. Storage metadata's MIME/type restriction alone is insufficient.
- Auth Admin ban/unban and profile status cannot be one cross-provider transaction; fail-closed ordering and reconciliation are specified but require integration tests.
- `SECURITY DEFINER` helpers, invoker views, column grants, and admin-only RPCs require exact migrations and adversarial PostgREST tests.
- Production plan quotas, backups, recovery, audit retention, and operating ownership remain unverified; settle them before production.
