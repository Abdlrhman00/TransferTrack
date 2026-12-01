# Current Task

## Phase 2 — Architecture Review & Refinement

**Status:** Phase 2 approved; documentation committed.
**Scope:** Architecture/development documents; no application code, database/project setup, dependency installation, tests, or deployment.

### Deliverables

- `docs/architecture/architecture.md`
- `docs/architecture/database.md`
- `docs/architecture/security.md`
- `docs/development/implementation-plan.md`
- `docs/development/decisions/architecture-decisions.md`
- Project state recorded at `docs/development/project-state.md`.

### Review items

- Approve the private identity-map, single-admin MFA/RLS model, safe projections/column grants, private streamed attachment routes, and currency bounds before M0/M2.
- Before M6, verify Vercel's 20 MiB upload beta/streamed download with 10 MB files; choose a validator for corrupt-file rejection.
- Before production, select provider tiers, actual admin identity/recovery, malware policy, retention, backups/recovery, audit retention, and operational targets.

Phase 3 has not started. M0 is the next milestone and requires a separate implementation instruction.
