# Recipient Transfer Details — V1 Screen Design

**Status:** Phase 3 / D5 approved  
**Role:** Recipient only

## Purpose and hierarchy

The detail screen lets a recipient review one authorized transfer and its explicitly authorized proof. Structure it as:

1. Breadcrumb or back action to My transfers, preserving list context where practical.
2. Page title and transfer description/title.
3. Primary fields: transfer date, amount with currency, recipient-owned context, method, and category.
4. Supporting fields: reference and notes where included in the approved recipient projection.
5. Authorized attachments section.
6. Return-to-history action.

The screen never exposes admin creator/timestamps as administrative context, internal recipient profile notes, audit history, archive-management metadata, or other recipients’ data.

## Transfer fields

- Transfer date remains date-only and does not shift with browser timezone.
- Amount always carries its stored currency code/label; no conversion or cross-currency comparison is shown.
- Method and category use the historical labels stored with the transfer.
- Reference and transfer notes may be shown because the approved recipient projection includes those transfer fields; internal recipient profile notes remain hidden.
- No edit, archive, restore, delete, status, or payment action is available.

## Authorized attachments

Use the approved D4.3 recipient attachment subset:

- Show only ready, nonremoved attachments whose per-file recipient visibility is enabled.
- The transfer must belong to the authenticated recipient, the profile must be active, and the transfer must be non-archived.
- Show safe filename/type/size and a Download action only.
- Do not show hidden-file existence, uploader context, visibility controls, upload/remove actions, storage identifiers, or public URLs.

If no authorized files are available, show `No attachments available for this transfer` without explaining whether hidden or removed files exist.

## States and responsive behavior

- **Loading:** Show scoped placeholders for transfer fields and attachments.
- **Denied/not found:** Use a generic unavailable response that does not reveal whether another recipient’s transfer exists.
- **Error:** Offer safe retry or return to My transfers; do not expose provider/storage details.
- **No attachments:** Use the privacy-safe empty state above.
- **Mobile:** Stack the primary fields and attachment cards; keep amount/currency, date, and Download actions readable and touch accessible.

## Architecture alignment

Every detail and attachment request rechecks the session, active recipient mapping, transfer ownership, archive state, and per-attachment visibility through the approved server/RLS boundary. Possession of an identifier or URL is insufficient.
