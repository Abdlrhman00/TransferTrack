# TransferTrack Project State

**Updated:** 2026-12-05
**Phase:** 4 — Implementation (M0, M1, and M2 complete and user-approved; M3 implementation in progress)
**Status:** M0 Project Foundation & Application Setup, M1 Repository and Environment Foundation, and M2 Database Schema, RLS, and Audit Foundation are complete and user-approved. M3 — Authentication, Authorization, and Account Lifecycle is implemented and verified but awaits manual acceptance; M3 is not marked complete or approved.

## Current state

- The repository now contains a minimal Next.js App Router application foundation in `src/`, strict TypeScript, Tailwind CSS semantic tokens from the approved design system, ESLint, shadcn/ui configuration, and npm scripts for local development, linting, typechecking, and builds.
- Product behavior is approved; only stale product status labels were corrected. No requirement text or behavior was changed.
- Refined documents define invoker-secure recipient projections, private identity mapping, single-admin MFA/RLS, admin-only lookup access, exact currency precision checks, actor provenance, failure-safe recipient provisioning, and private streamed attachment routes.
- The roadmap distinguishes decisions needed before schema work, attachment implementation, and production. M1–M5 no longer wait for production-tier, backup, or retention decisions.
- M1.1 setup adds the official Supabase CLI, version-controlled local configuration, an empty migrations directory and seed scaffold, environment placeholders, npm commands, and local setup documentation. No hosted project, business schema/migration, authentication workflow, or feature screen was created. No production infrastructure or deployment was used.
- M0 was directed as Project Foundation & Application Setup by the owner. This includes the app-shell portion listed under planned M1 in `implementation-plan.md`; remaining M1 work includes CI acceptance and the approved schema, RLS, and audit foundation. The implementation plan itself was not changed.

## Architecture and implementation checkpoints

- Phase 2 architecture and security documentation is approved and committed. Implementation-specific checks remain tracked in the architecture decisions and backlog.
- Before M6, verify Vercel's upload beta/streaming behavior and choose file validation/corruption inspection; before production, settle tier/quotas, actual admin identity, malware policy, retention, backups/recovery, and audit retention.
- D1 established the approved UX strategy, navigation, screen inventory, interaction patterns, Quiet financial workspace direction, and grouped Settings navigation.
- D2 approved shared visual tokens, component behavior, accessibility, responsive rules, and content conventions.
- D3 approved the admin dashboard structure, shell, metrics, charts, recent transfers, and interaction states.
- D4.1 approved the admin transfer list, detail, create/edit, and archive/restore workflows. D4.2 approved recipient management. D4.3 approved attachment management. D4.4 approved Settings and lookup management. D5 approved the recipient portal and shared access states. D6 approved Reports, CSV export, and Activity History. The final design completeness and implementation-readiness audit found the project READY FOR PHASE 4.

## Phase 4 progress

- M0 application foundation is complete: Next.js 16 App Router, TypeScript, Tailwind CSS 4, ESLint, shadcn/ui configuration, approved semantic design tokens, environment placeholders, and npm project scripts. No role routes or product workflows are implemented.
- Verification: `npm run lint`, `npm run typecheck`, and `npm run build` pass. The local development server returned HTTP 200 for `/`.
- M1.1 Supabase Local Development & Environment Setup is complete and manually verified by the owner. All eight reported checks passed: Docker engine starts; CLI version works; config validation passes; local stack starts; status shows running services; Studio opens; no business tables or migrations exist; services stop successfully. No failures or additional observations were reported.
- M1.2 Isolated Test Environment & Role-Test Fixture Strategy is complete and manually verified by the owner. Evidence: 7/7 unit tests, 6/6 local Auth integration tests, disposable Supabase stack startup, ownership-verified cleanup, no remaining disposable test containers, development Supabase configuration validation, and `git diff --check` all passed. Existing unrelated worktree changes were preserved.
- M2 is complete and user-approved. Final verified results: 82/82 pgTAP assertions, 6/6 Auth fixture integration tests, and 7/7 unit tests passed; lint, typecheck, build, Supabase config validation, and `git diff --check` passed; a fresh disposable database migration/reset passed; disposable resources were removed after ownership verification. Null-actor audit enforcement and its tests are implemented, attachment visibility and column-level grant coverage are verified, and the admin-capability/attachment-write documentation conflicts are resolved. No deployment or commit was performed.
- M2 provides the database foundation M3 depends on: private `user_access` mapping with one-to-one recipient and single-admin constraints, AAL2-aware `private.is_admin()`, active-recipient `private.current_recipient_profile_id()`, `recipient_profiles.is_active`, RLS/policies/column grants, invoker-safe recipient projections, append-only atomic audit with null-actor rejection and request-ID idempotency support, and the disposable local Auth/RLS test harness. M3 must add the approved controlled admin bootstrap and recipient-link/outcome operations; M2 did not add a browser-callable admin-creation path.
- M3 — Authentication, Authorization, and Account Lifecycle is implemented and verified but remains **in progress / awaiting manual acceptance**, not complete or approved. Implementation includes Supabase SSR session integration with HTTP-only app-scoped cookies, protected admin/recipient gates, genuine MFA/AAL2 enforcement in Next.js and direct PostgREST, a local-only single-admin bootstrap/rotation operator procedure and runbook, exact-provider-UUID recipient provisioning, fail-closed deactivation/reactivation with reconciliation, provider-managed recovery, generic errors, secure sign-out, and atomic lifecycle audit. Final automated evidence: 40/40 pgTAP assertions, 15/15 real local Auth/Next.js integration tests, 22/22 unit tests, lint, typecheck, production build, Supabase config validation, and `git diff --check` passed; disposable resources were removed after ownership verification. The bootstrap/rotation runbook and browser-level manual acceptance remain outstanding. No production Auth user, hosted project, deployment, or commit was used.
- M0, M1, and M2 remain closed and user-approved; none of their tasks have been reopened.

## Risks

- A private streaming route preserves HttpOnly sessions and current authorization checks, but Vercel's default 4.5 MB upload cap is below the product limit. The documented 20 MiB beta and streamed download must be verified in preview; otherwise attachment routes need a verified streaming host.
- File-content validation must reject corrupt inputs; select a validator/scanner approach and bound its memory/time before M6. Storage metadata's MIME/type restriction alone is insufficient.
- Auth Admin ban/unban and profile status cannot be one cross-provider transaction; fail-closed ordering and reconciliation are specified but require integration tests.
- `SECURITY DEFINER` helpers, invoker views, column grants, and admin-only RPCs require exact migrations and adversarial PostgREST tests.
- Production plan quotas, backups, recovery, audit retention, and operating ownership remain unverified; settle them before production.

## Phase 3 design review

- Approved deliverables: `docs/design/ux-strategy.md`, `docs/design/information-architecture.md`, and `docs/design/screen-inventory.md`.
- D1, D2, and D3 remain documentation-only. No application code, dependencies, database/Supabase project, tests, or deployment were added or run.
- Approved D2 deliverable: `docs/design/design-system.md`.
- Approved D3 deliverable: `docs/design/screens/admin-dashboard.md`.
- Approved D4.1 deliverables: `docs/design/screens/transfers-list.md`, `docs/design/screens/transfer-details.md`, `docs/design/screens/transfer-form.md`, and `docs/design/screens/transfer-archive-restore.md`.
- Approved D4.2 deliverables: `docs/design/screens/recipients-list.md`, `docs/design/screens/recipient-details.md`, `docs/design/screens/recipient-form.md`, and `docs/design/screens/recipient-access-management.md`.
- Approved D4.3 deliverable: `docs/design/screens/transfer-attachments.md`.
- Approved D4.4 deliverables: `docs/design/screens/settings-overview.md`, `docs/design/screens/categories-management.md`, `docs/design/screens/methods-management.md`, `docs/design/screens/currencies-management.md`, and `docs/design/screens/admin-account-settings.md`.
- Approved D5 deliverables: `docs/design/screens/recipient-portal-overview.md`, `docs/design/screens/recipient-transfers-list.md`, `docs/design/screens/recipient-transfer-details.md`, `docs/design/screens/recipient-profile.md`, and `docs/design/screens/authentication-access-states.md`.
- Approved D6 deliverables: `docs/design/screens/reports-overview.md`, `docs/design/screens/reports-filters-results.md`, `docs/design/screens/reports-csv-export.md`, and `docs/design/screens/activity-history.md`.
- Phase 3 final audit: `docs/development/final-readiness-audit.md`. No design-level blockers were identified. Implementation gates cover RLS/audit tests, auth partial-failure handling, exact currency constraints, attachment hosting/validation, CSV safety, Cairo date boundaries, and production operations.
- Phase 3 audit recorded the then-next task as owner approval to begin Phase 4; its statement that no implementation or dependencies had started describes that audit point in time. M0 and M1.1 progress are recorded above.
