# Backlog

## Phase 3 — UX/UI Design

- [x] D1 Owner review and approval: UX strategy, information architecture, screen inventory, interaction patterns, visual directions.
- [x] D2 Owner review and approval: design system.
- [x] D3 Owner review and approval: admin dashboard design.
- [x] D4.1 Owner review and approval: transfer management design.
- [x] D4.2 Owner review and approval: recipient management design.
- [x] D4.3 Owner review and approval: transfer attachment design.
- [x] D4.4 Owner review and approval: Settings and lookup-management design.
- [x] D5 Owner review and approval: recipient portal and access UX design.
- [x] D6 Owner review and approval: Reports and Activity design.
- [x] Final Design Completeness & Implementation Readiness Audit - READY FOR PHASE 4; owner approval to begin implementation is pending (`docs/development/final-readiness-audit.md`).

## Phase 4 — Implementation

- [x] M0 Project Foundation & Application Setup (owner-approved and complete; application foundation preserved).
- [x] M1 Repository and Environment Foundation (owner-approved and complete): local/CI Supabase, isolated test environment, migration workflow, CI checks, and role-test fixture strategy.
  - [x] M1.1 Supabase Local Development & Environment Setup: complete and manually verified by the owner; all eight reported checks passed with no failures or additional observations.
  - [x] M1.2 Isolated Test Environment & Role-Test Fixture Strategy: complete and manually verified by the owner; 7/7 unit tests, 6/6 local Auth integration tests, disposable stack startup, ownership-verified cleanup, no remaining disposable test containers, Supabase config validation, and `git diff --check` passed. Existing unrelated worktree changes were preserved.
- [x] M2 Database Schema, RLS, and Audit Foundation (owner-approved and complete): database schema, migrations, RLS, audit foundation, constraints, functions, indexes, triggers, and database security tests. Final verification passed: 82/82 pgTAP assertions, 6/6 Auth fixture integration tests, 7/7 unit tests, lint, typecheck, build, Supabase config validation, fresh disposable migration/reset, and ownership-verified cleanup. Null-actor audit enforcement is implemented and tested; attachment visibility and column-level grant coverage are verified; architecture documentation conflicts are resolved. No deployment or commit was performed.
- [ ] M3 Authentication, Authorization, and Account Lifecycle (active; implemented and verified, awaiting manual acceptance; not complete or approved). Includes SSR auth/gates, local single-admin bootstrap/rotation, MFA/AAL2, exact-UUID recipient provisioning, fail-closed lifecycle/reconciliation, provider recovery, secure sign-out, atomic lifecycle audit, and operator runbook. Evidence: 40/40 pgTAP assertions, 15/15 local Auth/Next.js integration tests, 22/22 unit tests, lint, typecheck, build, Supabase validation, and diff checks passed. Manual browser acceptance and production provider settings remain.
- [ ] M4 Recipient and settings management.
- [ ] M5 Transfer lifecycle and recipient views.
- [ ] M6 Private attachment workflows.
- [ ] M7 Search, dashboards, reports, and CSV.
- [ ] M8 Audit review and operational hardening.
- [ ] M9 E2E acceptance and production release (deployment requires separate explicit approval).

## Architecture and production decisions to carry forward

- [ ] Before M6, verify Vercel 10 MB request/stream response support and choose corrupt-file validation approach.
- [ ] Before M9 production readiness, resolve plan/quotas, admin identity/recovery, malware, retention, backup/recovery, audit retention, and operational ownership.
