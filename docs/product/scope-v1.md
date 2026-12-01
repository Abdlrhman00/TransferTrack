# TransferTrack — V1 Scope

**Status:** Approved for V1 (Phase 1 complete)

## V1 outcome

Deliver a secure, admin-first web application that records historical transfers, makes them searchable and reportable, and gives each provisioned recipient read-only access to only their own records and authorized proof.

## Features included in V1

### P0 — Required for launch

- Secure sign-in for an administrator and provisioned recipients.
- Administrator-provisioned recipient accounts with email-based provisioning and recovery through the chosen authentication provider; no application-managed plaintext passwords.
- One administrator role with full application management; recipient role is strictly read-only.
- Recipient profile create, view, and edit by admin; one active/deactivated status controls login and protected access. Deactivation/reactivation is audited; historical records are retained. Recipients can view permitted profile information but cannot edit it or see internal notes.
- Transfer create, view, edit, and archive; stable identifier, recipient, description, positive amount, currency, date, method, category, optional notes/reference, creator, and timestamps.
- No payment status workflow: each record represents a transfer reported as made.
- EGP as default currency and EGP/USD initially; admin selects currency per transfer; configurable/extensible currency list; reports group by currency with no conversion or mixed-currency grand total.
- Starter methods (Cash, Vodafone Cash, InstaPay, Bank transfer, Other) and categories (Support, Gift, Reimbursement, Personal, Other). Admin can add, rename, deactivate, and reactivate both in V1; historical associations and display are preserved.
- Private PDF/JPG/JPEG/PNG attachments, maximum 10 MB each and 5 per transfer. Recipient visibility is configurable per attachment and off by default. Only admin can remove; removal immediately revokes application access and is audited. No public URLs.
- Admin search/filter by period, recipient, method, category, currency, and amount range, plus text search across title/description, notes, and reference number.
- Recipient list/detail/search constrained to that recipient’s own records, with P0 filters for date range, category, method, and currency (and relevant text search).
- Admin dashboard with period totals by currency, count, recent transfers, and method/category breakdowns, plus transfer activity over time (counts and amounts grouped by currency) and a distinct recipient count. Dashboard summaries exclude archived records.
- CSV export of filtered admin results, with totals grouped by currency.
- Admin activity log for important transfer, recipient status, attachment, method/category/currency changes, including archive and restore.
- Archive requires confirmation; reason is optional. Admin can view and restore archived records; restore is audited. Archived records are excluded from default lists, reports, and dashboard totals. Permanent transfer deletion is unavailable.
- Africa/Cairo application timezone: transfer dates are date-only; created/modified timestamps are stored UTC and displayed in Cairo time; reporting uses Cairo calendar boundaries; dashboard defaults to the current Cairo calendar month.
- Responsive browser interface with loading, empty, validation, and error states.

### P1 — Include if implementation capacity permits without weakening P0

- Activity filters.
- Recipient summary totals.
- Conflict detection for simultaneous edits (especially relevant if more than one admin is later supported).

## Features excluded from V1

- Sending, scheduling, initiating, or verifying payments; provider/bank integrations; settlement confirmation.
- Accounting ledger, double-entry bookkeeping, reconciliation, budgets, tax or compliance reporting, exchange-rate conversion, or cross-currency totals.
- Multiple administrator roles, staff approval chains, multi-tenant organizations, or delegated permissions.
- Recipient-initiated requests, messaging, disputes, comments, or editing of transfer/profile data.
- Recipient access to administrative audit history.
- Automated recurring transfers, reminders, notifications, or bulk import unless separately approved.
- Native iOS/Android applications; desktop/mobile browser support is in scope.
- Advanced analytics, forecasting, custom report builders, scheduled reports, and PDF report generation.
- Public attachment links or sharing proof outside authenticated access.

## Explicit scope boundaries

- TransferTrack records what the administrator reports; it is not the source of truth for a bank/payment provider.
- Currency amounts remain in their original currencies. Any total across currencies is prohibited unless a future feature explicitly introduces conversion and exchange-rate provenance.
- An archive hides a record from ordinary views and totals but preserves it for administrative review; admin can restore it. V1 does not provide permanent transfer deletion.
- A recipient’s identity maps to one recipient profile. A recipient can never choose another profile or broaden their own access.
- Recipient deactivation blocks login and protected access in one state; reactivation restores access. Historical transfers remain retained.
- Attachment visibility follows both transfer ownership and the per-attachment visibility setting; it defaults off. Possession of an identifier or URL is not sufficient for access, and public URLs are prohibited.
- EGP is the default; EGP and USD are initially supported. Currency totals are always separate, with no exchange conversion or mixed-currency grand total.
- Transfer date is date-only. Timestamps are UTC at rest and displayed in Africa/Cairo; date filters and reports follow Cairo local calendar boundaries.
- V1 assumes a single administrator and a small recipient population. Capacity and uptime targets should be set before deployment, not implied by this scope.
- No detailed database schema or implementation framework is selected by this scope document.

## Known limitations

- No integration verifies that a transfer occurred or that its amount is correct.
- Reports and dashboard totals depend on the completeness and accuracy of manually entered records.
- Authentication provider and private storage/retention implementation must be chosen during architecture and must honor the approved product behavior.
- CSV is the only proposed export format.
- A single-administrator model may require a permission and audit review before adding additional administrators.
- Attachment retention/backups and malware scanning are operational implementation decisions to settle before launch; application access revocation on removal is mandatory.

## Potential future enhancements

- Multiple administrators with scoped roles and optional review/approval controls.
- Secure bulk import and duplicate detection.
- Additional export formats and scheduled reports.
- Optional transfer status only if a real operational need emerges, with clear distinction between recorded, sent, and independently verified.
- Recipient notifications when a transfer or proof is made available.
- Provider integration or reconciliation only with a defined security, legal, and operational case.
- Multi-currency conversion only with explicit exchange-rate source, timestamp, and reporting rules.
- Additional localization, accessibility improvements, and native applications based on actual user needs.

## Remaining product decisions

No product decisions remain open for the V1 scope defined here. Architecture and operations still need to select the authentication provider and private file storage approach and define attachment retention/backups and malware-scanning responsibilities without changing the approved limits, access rules, or revocation behavior.
