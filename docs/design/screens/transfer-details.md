# Admin Transfer Details — V1 Screen Design

**Status:** Phase 3 / D4.1 approved  
**Role:** Administrator only

## Purpose and hierarchy

The detail screen lets the admin verify the complete recorded transfer, understand its traceability context, and choose an approved record action. Structure the content in this order:

1. Breadcrumb back to the originating transfer list, preserving its filters where practical.
2. Page title with stable transfer identifier and archive status when applicable.
3. Primary record summary: recipient, transfer date, amount with currency, description/title.
4. Supporting transfer fields: method, category, reference, and notes.
5. Traceability context: creator, created timestamp, modified timestamp, displayed in Africa/Cairo time.
6. Attachment integration placeholder: a bounded list area showing only authorized metadata/actions; detailed attachment design is reserved for D4.3.
7. Record actions and relevant state feedback.

## Field presentation

- **Recipient:** Show the associated recipient name. This is admin-visible context; recipient-facing views are separately scoped.
- **Amount:** Show the exact stored amount with the currency code/label adjacent. Never convert or compare it as a different currency.
- **Transfer date:** Show the date-only value without timezone shifting.
- **Description/title:** Show the concise identifying text prominently.
- **Method and category:** Show the historical snapshot labels saved with the transfer, including when the current lookup value is inactive.
- **Reference:** Show when present; otherwise omit or display a clear absence without inventing a value.
- **Notes:** Show admin-entered notes in the admin detail context. These are not automatically recipient-visible and must not enter unauthorized recipient projections.
- **Created/modified context:** Show creator and timestamps as traceability information, with UTC-backed instants rendered in Africa/Cairo.
- **Archive state:** Show Archived and, where available, the archive reason and archive context. Do not imply deletion.

## Actions

- Edit the transfer record.
- Archive an active transfer through the D4.1 confirmation flow.
- Restore an archived transfer through the D4.1 restore flow.
- View/download or manage attachment metadata only through the integration boundary described below.
- Return to the transfer list.

There is no permanent delete action, payment action, settlement action, or accounting action.

## Attachment integration boundary

The detail structure reserves a supporting attachment area so the transfer record remains coherent. At D4.1, specify only that:

- The admin can see authorized attachment metadata associated with this transfer.
- Recipient visibility is represented as a clear state where relevant.
- The admin-only remove/visibility/upload actions connect to the later D4.3 design.
- No public URL, storage key, file contents, or unauthorized attachment is exposed.

File constraints, upload progress, visibility controls, removal behavior, and download presentation are intentionally not designed here.

## States

- **Loading:** Preserve breadcrumb and safe record context while fields load; avoid showing stale data as current.
- **Unavailable/not found:** Use a generic safe response that does not reveal whether a foreign or archived identifier exists outside the admin scope.
- **Archived:** Keep the record reviewable, mark Archived clearly, and offer Restore rather than edit actions that imply active status.
- **No optional values:** Keep the hierarchy readable when reference, notes, or attachments are absent.
- **Error:** Provide retry or return-to-list paths without exposing technical details.
- **Concurrent edit:** If the record changed since loading, explain the conflict and offer reload before saving changes.

## Responsive behavior

Desktop may use a two-column information grouping for supporting fields, but the primary summary remains first. Tablet and mobile use a single readable flow with amount/currency, date, recipient, and description kept prominent. Actions remain reachable without relying on hover, and long notes/references wrap safely.

## Privacy and architecture alignment

The detail screen is admin-only and uses server/database authorization. It does not define or weaken recipient projections. Admin-only notes, creator context, archive metadata, and attachment controls remain outside recipient-visible data. The page uses the approved server-authorized transfer query and private attachment route boundary.
