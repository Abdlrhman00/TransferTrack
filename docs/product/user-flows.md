# TransferTrack — User Flows

**Status:** Approved for V1 (Phase 1 complete). Diagrams describe the approved V1 behavior.

## Admin login

1. Administrator opens the sign-in page.
2. Enters credentials and submits.
3. On success, the system establishes an authenticated administrator session and opens the dashboard.
4. On failure, the system shows a generic error without revealing whether the account exists.
5. Sign-out ends the session. Account recovery uses the selected authentication provider’s secure capabilities.

```mermaid
flowchart TD
    A[Open sign-in] --> B[Enter credentials]
    B --> C{Authentication succeeds?}
    C -- Yes --> D[Open admin dashboard]
    C -- No --> E[Show generic error]
    E --> B
    D --> F[Sign out]
```

## Recipient login

1. Administrator provisions recipient access through the chosen authentication provider’s secure email-based capabilities; the application does not manage plaintext passwords.
2. Recipient follows the provider’s access/recovery process and signs in.
3. The system resolves the authenticated account to exactly one recipient profile and checks its active/deactivated state.
4. The recipient lands on their transfer list and may view (not edit) permitted profile information or a transfer.
5. Every page, search, total, and attachment request is limited to that profile’s records. Internal notes are never shown.
6. A deactivated account is denied, including an existing session’s subsequent protected request. Reactivation restores access subject to normal authorization.

```mermaid
flowchart TD
    A[Recipient signs in] --> B{Recipient active and linked to one profile?}
    B -- No --> C[Show access error]
    B -- Yes --> D[Resolve recipient profile]
    D --> E[Show own transfer list]
    E --> F[Open own transfer or profile]
    F --> G{Record belongs to this profile?}
    G -- Yes --> H[Show authorized details]
    G -- No --> I[Deny without revealing record]
```

## Recipient creation and management

1. Administrator opens Recipients and chooses Add recipient.
2. Enters the required name and any optional contact details or internal notes.
3. Saves the profile; the system validates it and records the administrative action.
4. Administrator provisions or associates account access using the configured access method.
5. Administrator can edit profile details, including contact information and internal notes, and deactivate/reactivate the profile. This single status blocks/restores sign-in and protected access; existing transfers are retained. Each status change is recorded.

## Recording a transfer

1. Administrator chooses New transfer.
2. Selects a recipient, enters description, positive amount, currency (default EGP; choose EGP or USD initially), date, method, and category; optionally adds notes, reference, and proof. Date is date-only.
3. System validates required fields, positive amount, and attachment limits.
4. On success, transfer and attachment references are saved; creator and UTC timestamps are recorded; activity history is updated. Timestamps display in Africa/Cairo local time.
5. Administrator sees the new detail page or list entry.

```mermaid
flowchart TD
    A[Choose New transfer] --> B[Enter transfer details]
    B --> C[Add optional notes, reference, proof]
    C --> D{Valid fields and files?}
    D -- No --> E[Show field or upload errors]
    E --> B
    D -- Yes --> F[Save transfer]
    F --> G[Record creator, timestamps, activity]
    G --> H[Show saved transfer]
```

## Editing a transfer

1. Administrator opens a transfer and chooses Edit.
2. Updates applicable fields and submits.
3. System validates the update, saves it, updates the modification timestamp, and appends an activity entry summarizing changes.
4. If the record changed since it was loaded, show a conflict and allow the administrator to reload before retrying.

## Viewing transfer details

- **Administrator:** Open from any transfer list/search result; see all transfer fields and attachments, with edit/archive actions.
- **Recipient:** Open only from their own list; see the transfer fields and only authorized attachments. Other-recipient identifiers are denied even if entered directly.

## Managing attachments

1. Administrator opens a transfer and adds a PDF/JPG/JPEG/PNG file (maximum 10 MB each, maximum 5 per transfer) or removes an existing file.
2. System validates type and limits, stores the file privately, associates it to the transfer, defaults recipient visibility to off, and records the change.
3. Administrator can view/download it.
4. Administrator may enable recipient visibility on an individual attachment. Recipient can view/download only if visibility is enabled and the file belongs to one of their own transfers.
5. Files have no public URLs. Failed upload leaves no visible broken file entry. Only the admin can remove an attachment; removal immediately revokes application access and is recorded.

## Searching and filtering

1. User opens the transfer list and enters text or selects filters.
2. Administrator can search title/description, notes, and reference number and filter by period, recipient, method, category, currency, amount, and archive inclusion. Recipients can filter by date range, category, method, and currency, and search relevant text, within their own records only. Date boundaries use Africa/Cairo local calendar time.
3. Results, count, and totals update for matching records; totals are separated by currency.
4. User can clear or adjust filters. Empty results retain the chosen criteria and explain that there were no matches.

## Reviewing dashboard

1. Administrator opens the dashboard; the default period is the current calendar month in Africa/Cairo.
2. Dashboard shows totals by currency, transfer count, recent transfers, and method/category breakdowns, plus a timeline of transfer counts and amounts by currency and the distinct recipient count.
3. Administrator selects another supported period; all summaries update for that period and exclude archived records.
4. No exchange-rate conversion or mixed-currency grand total is calculated. Transfer dates are date-only; creation/modification timestamps are stored UTC and displayed in Cairo local time.

## Generating reports

1. Administrator opens Reports (or the transfer list report view).
2. Applies date, recipient, method, category, currency, amount, text, and archive filters.
3. Reviews matching records and per-currency totals.
4. Exports the filtered result as CSV.
5. Export applies the same filters and access rules as the on-screen result.

## Reviewing activity history

1. Administrator opens Activity.
2. Reviews chronological events for transfer, recipient/access, attachment, method/category, and relevant setting changes.
3. Optionally filters by date, actor, action, or target if available.
4. Recipients do not access the administrative activity log in V1.

## Managing recipient access

1. Administrator opens a recipient profile.
2. Provisions account access through the chosen authentication provider’s secure email-based capabilities, or deactivates/reactivates the recipient.
3. System records actor, timestamp, and status change. There is one active/deactivated state, not separate profile and login states.
4. Deactivation blocks sign-in and protected requests; transfer records remain available to the administrator. Reactivation restores access subject to normal authorization.

## Archiving and restoring a transfer

1. Administrator chooses Archive on a transfer and confirms the action; may enter an optional reason.
2. System records the archive action and optional reason, and excludes the transfer from default lists, reports, and dashboard totals.
3. Administrator can view archived records and choose Restore.
4. System restores the record to active results according to its transfer date and current filters and records the restoration.
5. Permanent transfer deletion is not available in V1.

## Remaining flow decisions

No product-flow decisions remain open. The authentication provider and private storage approach are selected during architecture; their flows must satisfy the approved email provisioning, privacy, revocation, and attachment rules.
