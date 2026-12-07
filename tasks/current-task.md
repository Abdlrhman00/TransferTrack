# Current Task

## Phase 4 / M3 — Authentication, Authorization, and Account Lifecycle

**Status:** M0, M1, and M2 are complete and user-approved. M3 is the next and only active milestone, now implemented and verified but **not complete or approved**. No M3 implementation approval is implied.
**Approved plan scope:** M3 “Authentication, account provisioning, and session gates”: Supabase SSR session integration, controlled single-admin bootstrap (local/test identities only), invite-intent/provider/mapping/outcome flow, recipient mapping, deactivation/reactivation with Auth Admin ban coordination, generic errors, and sign-out.
**Source of truth:** `docs/development/implementation-plan.md` (M3), `docs/architecture/architecture.md`, `docs/architecture/security.md`, and `docs/architecture/database.md`. This is task preparation plus implementation evidence, not another design phase.

### M3 implementation status

- M3 authentication, authorization, and account-lifecycle implementation is in progress and awaiting manual acceptance.
- Files added/changed: `src/server/supabase/*`, `src/server/auth/*`, `src/server/services/*`, `src/app/auth/*`, `src/app/api/admin/access/*`, `src/app/admin/access/*`, `src/app/portal/*`, `src/components/*`, `src/lib/*`, `supabase/migrations/20261205000000_m3_auth_account_lifecycle.sql`, `supabase/tests/m3-account-lifecycle.test.sql`, `tests/integration/m3-auth-account-lifecycle.test.ts`, `tests/integration/m3-helpers.ts`, `scripts/admin-operator.mjs`, and `docs/development/account-bootstrap-rotation-runbook.md`.
- Implemented: SSR session cookie integration, protected gates, single-admin bootstrap/rotation operator procedure, MFA enrollment/challenge and AAL2 enforcement, recipient invitation/provisioning, deactivation/reactivation, provider-managed recovery, generic errors, secure sign-out, and atomic lifecycle audit.
- Verification: 40/40 pgTAP assertions and 15/15 real local Auth/Next.js integration tests passed; 22/22 unit tests passed; lint, typecheck, build, Supabase config validation, and `git diff --check` passed. Disposable resources were removed after ownership verification.
- Manual acceptance still required: run the bootstrap/rotation runbook, verify AAL2 sign-in and protected admin/recipient paths in a local browser, and review remaining production provider settings.
- No commit or deployment was performed; no production Auth users or hosted project were touched.

### M2 closure record

- M2 — Database Schema, RLS, and Audit Foundation is **COMPLETE / USER APPROVED**.
- Final verified results: **82/82 pgTAP assertions**, **6/6 Auth fixture integration tests**, and **7/7 unit tests** passed.
- Lint, typecheck, build, Supabase config validation, and `git diff --check` passed.
- A fresh disposable database migration/reset passed and disposable resources were removed after ownership verification.
- Null-actor audit enforcement is implemented and tested; legitimate authenticated admin mutations still produce atomic audit events.
- Attachment visibility (cross-recipient, hidden, removed, non-ready) and column-level privilege denial are covered by assertions.
- The admin-capability and attachment-write architecture documentation conflicts are resolved; user-JWT/RLS operations, narrow server-authorized privileged operations, and service-role Auth administration remain separate.
- No deployment or commit was performed. The earlier M2 implementation report is preserved as historical and was not rewritten.

### M3 dependencies on the completed M2 foundation

- `private.user_access` is the protected role map: one row per Auth UUID, at most one Auth UUID per recipient profile, role/profile consistency, and at most one admin row. It is not API-addressable and has no API-role table grants.
- `private.is_admin()` requires the mapped admin identity and `aal2`; `private.current_recipient_profile_id()` resolves only an active mapped recipient and returns NULL for inactive/unmapped users.
- `recipient_profiles.is_active`, RLS policies, column grants, and invoker-safe recipient projections already enforce direct PostgREST boundaries, recipient isolation, and inactive/unmapped denial.
- `activity_logs` and `audit_row_change()` provide append-only, transaction-atomic audit with null-actor rejection; `request_id` plus `(request_id, action)` uniqueness supports operation-intent/outcome idempotency.
- The disposable Supabase harness and local Auth fixtures provide the integration base. M3 requires local/test Auth identities only; no production Auth users are needed.
- M2 does not create an admin identity or expose admin-creation/browser bootstrap. M3 must supply the approved operator bootstrap and narrow recipient-link/outcome operations without broadening the identity-table grants.

### M3 task description — approved requirements only

#### 1. Authentication flows and protected sessions

- Integrate the official Supabase SSR session pattern and implement the approved sign-in, sign-out, and recovery entry points. Middleware may refresh sessions and redirect navigation, but it is a UX boundary, not authorization.
- Every protected server page, Server Action, Route Handler, service, and data-access operation obtains the authenticated user and rechecks the database role/profile mapping. Unknown, mismatched, and inactive users are rejected.
- Use HTTP-only, app-scoped cookies, Secure in production and SameSite=Lax or stricter; apply same-site/origin CSRF protections to state-changing endpoints; do not put tokens in localStorage. Check recipient active status immediately after authentication before establishing a protected session.
- Use generic login errors without account enumeration and include the approved auth-abuse/rate-limit protection requirement. Use local/test identities only.

#### 2. Admin bootstrap, MFA enrollment, and AAL2 enforcement

- Bootstrap exactly one admin through a controlled one-time operator procedure: create the local/test Auth identity, enable verified MFA, configure `TRANSFERTRACK_ADMIN_AUTH_USER_ID`, verify the intended UUID/account, then insert the sole matching `private.user_access` admin row through a migration/operator connection. Revoke bootstrap capability afterward.
- Prepare the operational bootstrap/rotation runbook. Bootstrap is never a browser-callable function; the application cannot create another admin. Rotation invalidates the old mapping before granting the new identity.
- Require verified MFA for the sole admin. Admin sign-in and every protected admin request check the Auth session, exact configured UUID, database admin mapping, and `aal2`. Password-only/AAL1 admin access is denied both in Next.js and by `private.is_admin()` for direct PostgREST.
- Test genuine local Auth MFA enrollment/challenge producing AAL2, not only injected JWT claims. Recipient MFA is not mandated by the approved product.

#### 3. Recipient provisioning and invitations

- Preserve the recoverable sequence: (1) create and audit the recipient profile; (2) write an invitation-intent event with an operation UUID under the admin JWT; (3) call Auth Admin invite; (4) link the **exact provider-returned Auth UUID** through an admin-checked narrow operation; (5) write the outcome event with the same operation UUID.
- Enforce one-to-one mapping and reject duplicate mappings. A provider-created but unmapped account has no `private.user_access` row and cannot access application data. Retry/reconcile by the exact provider identity under the admin session and complete mapping idempotently; never trust a client-supplied recipient UUID as identity proof.
- The recipient-link operation accepts only `role='recipient'`, checks `private.is_admin()`, validates a real Auth user and unlinked profile, and cannot create/modify admins or update/delete role rows. Do not log invitation links, tokens, passwords, or reset URLs.

#### 4. Recipient deactivation and reactivation

- Deactivate in the approved order: commit `is_active=false` and its audit event first, then perform Auth Admin ban. The inactive database state immediately denies subsequent app/RLS/Storage requests, including requests using an existing token. Check status immediately after authentication so provider-ban delay cannot establish a protected session.
- If the provider ban fails, access remains denied; record the external-operation failure, alert/retry, and reconcile provider state. Keep operations idempotent and expose pending operational outcomes to the admin.
- Reactivate in the reverse safe order: unban while the database profile remains inactive, then atomically set active and audit. If the database update fails, the unbanned user is still denied by the inactive-profile check. Reactivation restores only the existing mapped recipient scope; `is_active` remains the single product status.

#### 5. Password recovery and session handling

- Keep invitation and recovery provider-managed. The application never handles or stores plaintext passwords.
- Restrict recovery/invite redirects to configured application origins, test the recovery redirect, and return generic errors that do not enumerate accounts. Do not log recovery/invite tokens or links.

#### 6. Role/profile authorization and privileged-operation separation

- Ordinary application reads/writes use the user-scoped JWT so M2 RLS remains authoritative. Admin authorization requires the immutable configured UUID plus protected database mapping; never use email, middleware, client role fields, or mutable `user_metadata`.
- Recipient scope is derived from `auth.uid()` and the active M2 mapping, never from a request parameter. Return generic not-found behavior for foreign records.
- Keep narrow server-authorized privileged RPCs separate from ordinary data access and reserve the server-only service-role credential for Auth Admin operations after a verified admin session. Service-role credentials are never exposed to the browser and are not used for ordinary SQL reads/writes or as a substitute for authorization.

#### 7. Authentication lifecycle failure handling

- Exercise every provider/database partial failure and retry: invite succeeds but link/outcome fails; duplicate/already-linked mapping; deactivation database commit succeeds but ban fails; reactivation unban succeeds but activation fails; provider response is lost; reconciliation finds an intent without an outcome.
- Keep fail-closed ordering, idempotent retries, and operation UUID correlation. A lost provider response is not recorded as success. Reconciliation reports unresolved intents/outcomes rather than silently losing them.

#### 8. Account-lifecycle audit requirements

- Record recipient create/provision-link/deactivate/reactivate and relevant admin auth/provision actions. External Auth Admin operations use intent and success/failure outcome events with the same operation/request UUID.
- Derive actors from `auth.uid()` on user-scoped paths; do not accept actor identity from the client. Keep database mutation and audit insertion atomic and use the M2 append-only/null-actor protections.
- Do not log passwords, tokens, invite/reset URLs, secrets, raw request bodies, or unnecessary sensitive values. Do not claim to capture every provider sign-in unless an appropriately secured provider hook is configured.

### M3 acceptance criteria and required tests

Approved M3 acceptance criteria:

1. Unauthenticated requests are denied.
2. Only the configured admin may administer.
3. Each recipient is mapped exactly once.
4. A deactivated recipient is blocked on the next protected request even with an existing token.
5. Recovery is provider-based.
6. No plaintext password handling occurs.

Security-critical tests required before M3 approval:

- Admin, recipient, unmapped, and unauthenticated sign-in/denial; generic errors; protected-session and sign-out behavior.
- Real admin MFA enrollment/challenge and AAL2 enforcement in both Next.js and direct PostgREST; AAL1 admin denial.
- Invitation association using the exact provider UUID, duplicate mapping rejection, and unmapped-account denial.
- Provider-managed recovery redirect restricted to configured origins; no plaintext password or token/link logging.
- Deactivation during an active session, reactivation restoring only the mapped scope, and every provider/database partial-failure/retry/reconciliation path.
- Direct PostgREST role-escalation denial; service-role is never used for ordinary SQL access.
- Correct operation-intent/outcome audit actor, correlation, idempotency, and absence of secrets.

### Approved deliverables and preparation constraints

- Deliverables when implementation is approved: Auth routes, server-side authorization gates, provisioning service, and operational bootstrap/rotation runbook.
- M3 implementation now includes those deliverables, but M3 is not marked complete or approved.
- Not done in this preparation: no deployment, no commit, no hosted project mutation, and no production Auth users.
- M0, M1, and M2 remain closed. M3 is the only active milestone and awaits manual acceptance; M4 has not started.
